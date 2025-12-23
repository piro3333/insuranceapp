import { NextRequest, NextResponse } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { pgPool, chatCompletion, searchClient, fetchBlobMetadata } from "@/lib/azure/clients";

const DB_TIMEOUT_MS = Number(process.env.RAG_DB_TIMEOUT_MS ?? 5000);
const SEARCH_TIMEOUT_MS = Number(process.env.RAG_SEARCH_TIMEOUT_MS ?? 5000);
const BLOB_ACCOUNT = process.env.AZURE_STORAGE_ACCOUNT;
const BLOB_CONTAINER = process.env.AZURE_STORAGE_CONTAINER;

function buildBlobUrl(path?: string, fileName?: string): string | null {
  const tryDecode = (value: string) => {
    try {
      const decoded = Buffer.from(value, "base64").toString("utf8");
      return decoded;
    } catch {
      return value;
    }
  };

  if (path) {
    const candidate = tryDecode(path);
    if (candidate.startsWith("https://")) return candidate;
    if (BLOB_ACCOUNT && BLOB_CONTAINER) {
      return `https://${BLOB_ACCOUNT}.blob.core.windows.net/${BLOB_CONTAINER}/${candidate.replace(/^\/+/, "")}`;
    }
    return candidate;
  }

  if (fileName) {
    if (fileName.startsWith("https://")) return fileName;
    if (BLOB_ACCOUNT && BLOB_CONTAINER) {
      return `https://${BLOB_ACCOUNT}.blob.core.windows.net/${BLOB_CONTAINER}/${fileName}`;
    }
    return fileName;
  }

  return null;
}

async function runWithTimeout<T>(fn: () => Promise<T>, ms: number): Promise<T | null> {
  try {
    return await Promise.race([
      fn(),
      new Promise<T | null>((resolve) => setTimeout(() => resolve(null), ms)),
    ]);
  } catch {
    return null;
  }
}

type QueryBody = {
  plan_id: string;
  question: string;
};

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/query", time: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  try {
    // Quick visibility that route is invoked
    // eslint-disable-next-line no-console
    console.log("/api/query invoked");

    const body = (await req.json()) as QueryBody;
    if (!body?.plan_id || !body?.question) {
      return NextResponse.json({ error: "Missing plan_id or question" }, { status: 400 });
    }

    // Allow per-request toggles via headers, fallback to env
    const h = req.headers;
    const disableDb = h.get("x-rag-disable-db") === "1" || process.env.RAG_DISABLE_DB === "1";
    const disableSearch = h.get("x-rag-disable-search") === "1" || process.env.RAG_DISABLE_SEARCH === "1";
    const disableOpenAI = h.get("x-rag-disable-openai") === "1" || process.env.RAG_DISABLE_OPENAI === "1";

    const db = disableDb ? null : drizzle(pgPool);

    // 1) Fetch structured data from Postgres for the plan
    let plan = { rows: [] as any[] } as any;
    let benefits = { rows: [] as any[] } as any;
    let serviceTypes = { rows: [] as any[] } as any;
    if (!disableDb && db) {
      const [planResult, benefitsResult, serviceTypesResult] = await Promise.all([
        runWithTimeout(() => db.execute(sql`select * from insurance_plans where plan_id = ${body.plan_id} limit 1`), DB_TIMEOUT_MS),
        runWithTimeout(() => db.execute(sql`select * from plan_benefits where plan_id = ${body.plan_id} limit 200`), DB_TIMEOUT_MS),
        runWithTimeout(() => db.execute(sql`select * from service_types limit 200`), DB_TIMEOUT_MS),
      ]);
      plan = planResult ?? plan;
      benefits = benefitsResult ?? benefits;
      serviceTypes = serviceTypesResult ?? serviceTypes;
    }

    // 2) Query Cognitive Search for relevant passages
    let passages: Array<{ id?: string; metadata_storage_name?: string; metadata_storage_path?: string; content?: string; plan_id?: string | null }> = [];
    if (!disableSearch) {
      const searchCollected = await runWithTimeout(async () => {
        const escapedPlanId = body.plan_id.replace(/'/g, "''");
        const results = await searchClient.search(body.question, {
          searchFields: ["content", "metadata_storage_name"],
          top: 5,
          filter: `metadata_planid eq '${escapedPlanId}'`,
        });
        const collected: Array<{ id?: string; metadata_storage_name?: string; metadata_storage_path?: string; content?: string; plan_id?: string | null }> = [];
        for await (const result of results.results) {
          const doc: any = result.document;
          collected.push({
            id: doc.id,
            metadata_storage_name: doc.metadata_storage_name,
            metadata_storage_path: doc.metadata_storage_path,
            content: doc.content,
            plan_id: doc.metadata_planid ?? null,
          });
        }
        return collected;
      }, SEARCH_TIMEOUT_MS);
      passages = searchCollected ?? passages;
    }

    const decoratedPassages = await Promise.all(
      passages.map(async (p) => {
        const url = buildBlobUrl(p.metadata_storage_path, p.metadata_storage_name);
        let planIdFromMetadata = p.plan_id ?? null;
        if (!planIdFromMetadata && url) {
          const metadata = await fetchBlobMetadata(url);
          const metaPlan = metadata?.planid || metadata?.plan_id;
          if (metaPlan) planIdFromMetadata = metaPlan;
        }
        return {
          ...p,
          resolvedUrl: url,
          plan_id: planIdFromMetadata,
        };
      })
    );

    const filteredPassages = decoratedPassages.filter((p) => !p.plan_id || p.plan_id === body.plan_id);

    // 3) Compose a prompt to summarize with both sources
    const systemPrompt = `You are a healthcare benefits assistant. Answer the user's question using both structured plan data and retrieved passages. Be concise and specific. If information is unclear, say so and suggest next steps. Return a short answer, then bullet next steps, and cite source filenames when using passages.`;

    const structuredContext = {
      plan: plan.rows?.[0] ?? null,
      benefits: benefits.rows ?? [],
      service_types: serviceTypes.rows ?? [],
    };

    const retrievedContext = filteredPassages
      .map((p, i) => ({
        index: i + 1,
        file: p.metadata_storage_name,
        url: p.resolvedUrl,
        content: p.content,
      }))
      .slice(0, 5);

    const userPrompt = `Question: ${body.question}\n\nStructured Plan Data (JSON):\n${JSON.stringify(structuredContext, null, 2)}\n\nRetrieved Passages (JSON):\n${JSON.stringify(retrievedContext, null, 2)}\n\nCompose the final answer now.`;

    let text = "";
    if (!disableOpenAI) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        text = await chatCompletion([
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ], 0.2);
        clearTimeout(timeout);
      } catch (e) {
        text = "I analyzed available data and compiled findings below.";
      }
    } else {
      text = "I analyzed available data and compiled findings below.";
    }

    return NextResponse.json({
      answer: text,
      passages: retrievedContext,
      debug: {
        disableDb,
        disableSearch,
        disableOpenAI,
        planRow: structuredContext.plan ? 1 : 0,
        benefitCount: structuredContext.benefits?.length ?? 0,
        serviceTypesCount: structuredContext.service_types?.length ?? 0,
        passageCount: retrievedContext.length,
        lastSearchCount: passages.length,
        searchIds: filteredPassages.map((p) => p.id).filter(Boolean),
      },
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
  }
}


