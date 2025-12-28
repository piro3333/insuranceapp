import { NextRequest, NextResponse } from "next/server";
import { drizzle } from "drizzle-orm/node-postgres";
import { sql } from "drizzle-orm";
import { pgPool, chatCompletion, fetchBlobMetadata } from "@/lib/azure/clients";
import {
  searchPlan,
  searchByPlanLabel,
  searchWithFuzzyPlan,
  buildRAGContext,
  findPlanById,
  findPlanByLabel,
  fuzzyMatchPlan,
  PlanMapping,
} from "@/lib/rag";

const DB_TIMEOUT_MS = Number(process.env.RAG_DB_TIMEOUT_MS ?? 5000);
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
  // ═══ New plan-locked format ═══
  /** Plan ID (e.g., "WV_PEIA_A") - exact match */
  planId?: string;
  /** Plan label from dropdown (e.g., "PEIA - Plan A (State Employees)") - exact match */
  planLabel?: string;
  /** Natural language plan description for voice AI (e.g., "I have aetna medicaid") - fuzzy match */
  planDescription?: string;
  /** State code (defaults to "WV") */
  stateCode?: string;
  /** The user's question */
  question: string;
  /** Include related docs like rules and drug lists (default: true) */
  includeRelated?: boolean;
  /** Max chunks to retrieve (default: 8) */
  maxChunks?: number;
  
  // ═══ Legacy format (backwards compatible) ═══
  company?: string | null;
  plan?: string | null;
  plan_id?: string;
};

export async function GET() {
  return NextResponse.json({ ok: true, route: "/api/query", time: new Date().toISOString() });
}

export async function POST(req: NextRequest) {
  try {
    console.log("/api/query invoked");

    const body = (await req.json()) as QueryBody;
    if (!body?.question) {
      return NextResponse.json({ error: "Missing question" }, { status: 400 });
    }

    const stateCode = body.stateCode || "WV";
    const includeRelated = body.includeRelated !== false;
    const maxChunks = body.maxChunks || 8;

    // Allow per-request toggles via headers, fallback to env
    const h = req.headers;
    const disableDb = h.get("x-rag-disable-db") === "1" || process.env.RAG_DISABLE_DB === "1";
    const disableSearch = h.get("x-rag-disable-search") === "1" || process.env.RAG_DISABLE_SEARCH === "1";
    const disableOpenAI = h.get("x-rag-disable-openai") === "1" || process.env.RAG_DISABLE_OPENAI === "1";

    // ─────────────────────────────────────────────────────────────────────────
    // Resolve the plan from various input formats
    // ─────────────────────────────────────────────────────────────────────────
    
    let resolvedPlan: PlanMapping | undefined;
    let planMatchMethod: "planId" | "planLabel" | "planDescription" | "legacy" | "none" = "none";

    // Priority 1: Exact plan ID
    if (body.planId) {
      resolvedPlan = findPlanById(stateCode, body.planId);
      planMatchMethod = "planId";
    }
    // Priority 2: Exact plan label (from dropdown)
    else if (body.planLabel) {
      resolvedPlan = findPlanByLabel(stateCode, body.planLabel);
      planMatchMethod = "planLabel";
    }
    // Priority 3: Fuzzy match from description (voice AI)
    else if (body.planDescription) {
      resolvedPlan = fuzzyMatchPlan(stateCode, body.planDescription);
      planMatchMethod = "planDescription";
    }
    // Priority 4: Legacy format - try to fuzzy match from company/plan
    else if (body.company || body.plan || body.plan_id) {
      const legacyQuery = [body.company, body.plan, body.plan_id].filter(Boolean).join(" ");
      resolvedPlan = fuzzyMatchPlan(stateCode, legacyQuery);
      planMatchMethod = "legacy";
    }

    if (!resolvedPlan) {
      return NextResponse.json({
        error: "Could not identify insurance plan",
        hint: "Provide planId, planLabel, or planDescription",
        received: {
          planId: body.planId,
          planLabel: body.planLabel,
          planDescription: body.planDescription,
          legacy: { company: body.company, plan: body.plan, plan_id: body.plan_id },
        },
      }, { status: 400 });
    }

    console.log(`[RAG] Resolved plan: ${resolvedPlan.label} (${resolvedPlan.planId}) via ${planMatchMethod}`);

    // ─────────────────────────────────────────────────────────────────────────
    // Fetch structured data from Postgres (if available)
    // ─────────────────────────────────────────────────────────────────────────
    
    const db = disableDb ? null : drizzle(pgPool);
    let planData = { rows: [] as any[] } as any;
    let benefits = { rows: [] as any[] } as any;
    let serviceTypes = { rows: [] as any[] } as any;

    if (!disableDb && db) {
      const planSearchTerm = resolvedPlan.planId;
      const [planResult, benefitsResult, serviceTypesResult] = await Promise.all([
        runWithTimeout(
          () => db.execute(sql`SELECT * FROM insurance_plans WHERE plan_id ILIKE ${'%' + planSearchTerm + '%'} OR plan_name ILIKE ${'%' + planSearchTerm + '%'} LIMIT 1`),
          DB_TIMEOUT_MS
        ),
        runWithTimeout(
          () => db.execute(sql`SELECT * FROM plan_benefits WHERE plan_id ILIKE ${'%' + planSearchTerm + '%'} LIMIT 200`),
          DB_TIMEOUT_MS
        ),
        runWithTimeout(
          () => db.execute(sql`SELECT * FROM service_types LIMIT 200`),
          DB_TIMEOUT_MS
        ),
      ]);
      planData = planResult ?? planData;
      benefits = benefitsResult ?? benefits;
      serviceTypes = serviceTypesResult ?? serviceTypes;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Plan-Locked RAG Search
    // ─────────────────────────────────────────────────────────────────────────
    
    let searchResult;
    let ragContext = "";

    if (!disableSearch) {
      try {
        searchResult = await searchPlan(resolvedPlan.planId, body.question, {
          includeRelated,
          top: maxChunks,
          stateCode,
        });

        console.log(`[RAG] Found ${searchResult.chunks.length} chunks in ${searchResult.searchDurationMs}ms`);

        // Build optimized context for LLM
        ragContext = buildRAGContext(searchResult, 4000);
      } catch (err) {
        console.error("[RAG] Search error:", err);
        // Continue without search results
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Build LLM Prompt
    // ─────────────────────────────────────────────────────────────────────────
    
    const systemPrompt = `You are a healthcare benefits assistant for ${resolvedPlan.label}.

Your role:
- Answer questions about this specific insurance plan
- Be concise and specific
- Quote copays, deductibles, and coverage limits when available
- If information is unclear, say so and suggest the member call their plan
- Cite source documents when referencing specific information

Plan: ${resolvedPlan.label}
Category: ${resolvedPlan.category}
State: ${stateCode}`;

    const structuredContext = {
      plan: planData.rows?.[0] ?? null,
      benefits: benefits.rows ?? [],
      service_types: serviceTypes.rows ?? [],
    };

    // Format passages for response
    const passagesForResponse = searchResult?.chunks.slice(0, 5).map((chunk, i) => ({
      index: i + 1,
      file: chunk.sourceFilename,
      planId: chunk.planId,
      score: chunk.score,
      content: chunk.content.length > 500 ? chunk.content.slice(0, 500) + "..." : chunk.content,
    })) ?? [];

    const userPrompt = `Question: ${body.question}

${ragContext ? `## Retrieved Plan Documents\n\n${ragContext}` : ""}

${structuredContext.plan ? `## Structured Plan Data\n${JSON.stringify(structuredContext, null, 2)}` : ""}

Answer the member's question based on the information above. Be specific and cite sources.`;

    // Log token estimate
    const estimatedTokens = Math.ceil((systemPrompt.length + userPrompt.length) / 4);
    console.log(`[RAG] Estimated prompt tokens: ${estimatedTokens}`);

    // ─────────────────────────────────────────────────────────────────────────
    // Generate Response
    // ─────────────────────────────────────────────────────────────────────────
    
    let text = "";
    const voiceFallback = searchResult?.chunks.length 
      ? "I found some relevant information in your plan documents, but I'm having trouble summarizing it right now. Could you try asking your question in a different way?"
      : "I'm having trouble looking that up right now. Could you try rephrasing your question?";

    if (!disableOpenAI) {
      try {
        text = await chatCompletion([
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ], 0.2);
      } catch (e) {
        console.error("[RAG] OpenAI call failed:", e);
        text = voiceFallback;
      }
    } else {
      text = voiceFallback;
    }

    return NextResponse.json({
      answer: text,
      plan: {
        id: resolvedPlan.planId,
        label: resolvedPlan.label,
        category: resolvedPlan.category,
        filename: resolvedPlan.filename,
        matchMethod: planMatchMethod,
      },
      passages: passagesForResponse,
      debug: {
        stateCode,
        disableDb,
        disableSearch,
        disableOpenAI,
        includeRelated,
        planRow: structuredContext.plan ? 1 : 0,
        benefitCount: structuredContext.benefits?.length ?? 0,
        chunkCount: searchResult?.chunks.length ?? 0,
        searchDurationMs: searchResult?.searchDurationMs ?? 0,
        estimatedTokens,
      },
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json({ error: err?.message || "Internal Server Error" }, { status: 500 });
  }
}
