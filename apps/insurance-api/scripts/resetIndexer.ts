/**
 * Reset and rerun the chunked indexer
 * Forces reprocessing of all documents
 * 
 * Usage:
 *   npm run indexer:reset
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

const indexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  console.log(`🔄 Resetting indexer: ${INDEXER_NAME}\n`);

  try {
    // Reset the indexer (clears high water mark, forces reprocessing)
    await indexerClient.resetIndexer(INDEXER_NAME);
    console.log("   ✓ Indexer reset (will reprocess all documents)\n");

    // Run the indexer
    console.log("🚀 Starting indexer...");
    await indexerClient.runIndexer(INDEXER_NAME);
    console.log("   ✓ Indexer started\n");

    console.log("📊 Check progress with: npm run indexer:status");
  } catch (err: any) {
    if (err.statusCode === 404) {
      console.log(`❌ Indexer "${INDEXER_NAME}" not found.`);
      console.log(`   Run: npm run setup:chunked-indexer`);
    } else {
      throw err;
    }
  }

  console.log("");
}

main().catch((err) => {
  console.error("Error:", err.message || err);
  process.exit(1);
});

