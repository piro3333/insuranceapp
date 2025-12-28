/**
 * Detailed indexer status with warnings/errors
 */

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchIndexerClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const INDEXER_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEXER || "insurance-chunks-indexer";

const client = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  const status = await client.getIndexerStatus(INDEXER_NAME);
  const lastResult = status.lastResult;
  
  console.log("Last Result:", JSON.stringify(lastResult, null, 2));
}

main().catch(console.error);

