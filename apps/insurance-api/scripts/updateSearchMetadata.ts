const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

import { BlobServiceClient } from "@azure/storage-blob";
import { SearchClient, AzureKeyCredential } from "@azure/search-documents";

const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = requiredEnv("AZURE_STORAGE_CONTAINER");
const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const AZURE_SEARCH_INDEX_NAME = requiredEnv("AZURE_SEARCH_INDEX_NAME");

async function main() {
  const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
  const containerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);
  const searchClient = new SearchClient(
    AZURE_SEARCH_ENDPOINT,
    AZURE_SEARCH_INDEX_NAME,
    new AzureKeyCredential(AZURE_SEARCH_API_KEY)
  );

  const docs: Array<Record<string, unknown>> = [];

  for await (const blob of containerClient.listBlobsFlat()) {
    const blobClient = containerClient.getBlobClient(blob.name);
    const props = await blobClient.getProperties();
    const metadata = props.metadata ?? {};
    const planId = metadata.planid || metadata.plan_id;
    if (!planId) {
      console.warn(`Skipping ${blob.name} (missing plan metadata)`);
      continue;
    }
    const url = blobClient.url;
    const base64 = Buffer.from(url, "utf8").toString("base64");
    const paddingMatch = base64.match(/=+$/);
    const paddingCount = paddingMatch ? paddingMatch[0].length : 0;
    const trimmed = paddingMatch ? base64.slice(0, -paddingCount) : base64;
    const key = `${trimmed}${paddingCount}`;
    docs.push({
      id: key,
      metadata_planid: planId,
      metadata_storage_name: blob.name,
      metadata_storage_path: url,
    });
  }

  if (docs.length === 0) {
    console.log("No documents to update.");
    return;
  }

  const batches = [];
  const chunkSize = 1000;
  for (let i = 0; i < docs.length; i += chunkSize) {
    batches.push(docs.slice(i, i + chunkSize));
  }

  for (const batch of batches) {
    await searchClient.mergeOrUploadDocuments(batch);
  }

  console.log(`Updated ${docs.length} documents with metadata.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
