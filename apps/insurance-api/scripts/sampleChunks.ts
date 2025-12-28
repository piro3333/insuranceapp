/**
 * Sample a few documents from the chunks index
 */

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const INDEX_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEX || "insurance-chunks";

const searchClient = new SearchClient(
  AZURE_SEARCH_ENDPOINT,
  INDEX_NAME,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  console.log(`📑 Sampling chunks from: ${INDEX_NAME}\n`);

  const results = await searchClient.search("*", {
    top: 5,
    select: ["id", "source_filename", "state_code", "plan_id", "content"],
  });

  let count = 0;
  for await (const result of results.results) {
    count++;
    const doc = result.document as any;
    console.log(`─── Document ${count} ───`);
    console.log(`  ID: ${doc.id}`);
    console.log(`  File: ${doc.source_filename}`);
    console.log(`  State: ${doc.state_code}`);
    console.log(`  Plan: ${doc.plan_id}`);
    console.log(`  Content length: ${doc.content?.length || 0} chars`);
    console.log(`  Content preview: ${doc.content?.slice(0, 200)}...`);
    console.log("");
  }

  console.log(`Total sampled: ${count}`);
}

main().catch(console.error);

