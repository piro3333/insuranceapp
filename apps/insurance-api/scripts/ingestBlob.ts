/*
  Usage:
  npm run ingest:blob -- https://<account>.blob.core.windows.net/<container>/<blob>.pdf PLAN_ID FILE_NAME(optional)
*/

import { BlobServiceClient } from "@azure/storage-blob";
import crypto from "crypto";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = requiredEnv("AZURE_STORAGE_CONTAINER");

const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
const containerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);

function makeSearchId(planId: string, fileName: string, blobName: string): string {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");
  const plan = normalize(planId);
  const baseName = normalize(fileName.replace(/\.[^.]+$/, ""));
  const hash = crypto.createHash("sha1").update(`${planId}:${fileName}:${blobName}`).digest("hex").slice(0, 8);
  let candidate = [plan, baseName, hash].filter(Boolean).join("-");
  if (!candidate) candidate = hash;
  if (candidate.length > 60) candidate = `${candidate.slice(0, 52)}-${hash}`;
  return candidate;
}

async function main() {
  const blobUrl = process.argv[2];
  const planId = process.argv[3];
  const providedName = process.argv[4] || undefined;
  if (!blobUrl || !planId) {
    console.error("Usage: npm run ingest:blob -- <BLOB_URL> PLAN_ID FILE_NAME(optional)");
    process.exit(1);
  }

  const url = new URL(blobUrl);
  let blobName = decodeURIComponent(url.pathname.replace(/^\/+/, ""));
  if (blobName.startsWith(`${AZURE_STORAGE_CONTAINER}/`)) {
    blobName = blobName.slice(AZURE_STORAGE_CONTAINER.length + 1);
  }
  const fileName = providedName || blobName.split("/").pop() || "document.pdf";

  const blobClient = containerClient.getBlobClient(blobName);
  const exists = await blobClient.exists();
  if (!exists) {
    console.error(`Blob ${blobName} not found in container ${AZURE_STORAGE_CONTAINER}`);
    process.exit(1);
  }

  const searchId = makeSearchId(planId, fileName, blobName);
  await blobClient.setMetadata({ planid: planId, originalfilename: fileName, searchid: searchId });

  console.log(
    JSON.stringify(
      {
        status: "ok",
        blobName,
        blobUrl,
        container: AZURE_STORAGE_CONTAINER,
        planId,
        searchId,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});


