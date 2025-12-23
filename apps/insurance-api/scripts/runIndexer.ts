/*
  Usage:
  npm run run:indexer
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
const AZURE_SEARCH_INDEXER_NAME = process.env["AZURE_SEARCH_INDEXER_NAME"] || "openscope-blob-indexer";

const indexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  await indexerClient.runIndexer(AZURE_SEARCH_INDEXER_NAME);
  console.log(JSON.stringify({ status: "indexer_started", indexer: AZURE_SEARCH_INDEXER_NAME }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
