/**
 * Check the status of the chunked indexer
 * 
 * Usage:
 *   npm run indexer:status
 */

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchIndexerClient, SearchIndexClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const INDEXER_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEXER || "insurance-chunks-indexer";
const INDEX_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEX || "insurance-chunks";

const indexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

const indexClient = new SearchIndexClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

async function main() {
  console.log("📊 Indexer Status\n");

  try {
    const status = await indexerClient.getIndexerStatus(INDEXER_NAME);
    const lastResult = status.lastResult;

    console.log(`Indexer: ${INDEXER_NAME}`);
    console.log(`Status:  ${status.status}`);
    
    if (lastResult) {
      console.log(`\nLast Run:`);
      console.log(`  Status:     ${lastResult.status}`);
      console.log(`  Start:      ${lastResult.startTime?.toISOString() || "N/A"}`);
      console.log(`  End:        ${lastResult.endTime?.toISOString() || "N/A"}`);
      console.log(`  Items:      ${lastResult.itemCount || 0} processed`);
      console.log(`  Failed:     ${lastResult.failedItemCount || 0}`);
      
      if (lastResult.errors && lastResult.errors.length > 0) {
        console.log(`\n⚠️  Errors:`);
        for (const err of lastResult.errors.slice(0, 5)) {
          console.log(`  - ${err.errorMessage || JSON.stringify(err)}`);
        }
        if (lastResult.errors.length > 5) {
          console.log(`  ... and ${lastResult.errors.length - 5} more`);
        }
      }

      if (lastResult.warnings && lastResult.warnings.length > 0) {
        console.log(`\n⚠️  Warnings: ${lastResult.warnings.length}`);
      }
    }

    // Get document count from index
    console.log(`\n📑 Index: ${INDEX_NAME}`);
    try {
      const indexStats = await indexClient.getIndexStatistics(INDEX_NAME);
      console.log(`  Documents: ${indexStats.documentCount?.toLocaleString() || 0} chunks`);
      console.log(`  Size:      ${((indexStats.storageSize || 0) / 1024 / 1024).toFixed(2)} MB`);
    } catch {
      console.log(`  (Index not found or empty)`);
    }

  } catch (err: any) {
    if (err.statusCode === 404) {
      console.log(`Indexer "${INDEXER_NAME}" not found.`);
      console.log(`Run: npm run setup:chunked-indexer`);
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

