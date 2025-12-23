/*
  Usage:
  ts-node scripts/ingestPDF.ts /absolute/path/to/file.pdf PLAN_ID
*/

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { BlobServiceClient } from "@azure/storage-blob";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = requiredEnv("AZURE_STORAGE_CONTAINER");

const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
const blobContainerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);

function makeSearchId(planId: string, fileName: string, blobName: string): string {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

  const baseName = normalize(fileName.replace(/\.[^.]+$/, ""));
  const plan = normalize(planId);
  const hash = crypto.createHash("sha1").update(`${planId}:${fileName}:${blobName}`).digest("hex").slice(0, 8);
  let candidate = [plan, baseName, hash].filter(Boolean).join("-");
  if (!candidate) candidate = hash;
  if (candidate.length > 60) candidate = `${candidate.slice(0, 52)}-${hash}`;
  return candidate;
}

async function main() {
  const pdfPath = process.argv[2];
  const planId = process.argv[3];
  if (!pdfPath || !planId) {
    console.error("Usage: ts-node scripts/ingestPDF.ts /path/to/file.pdf PLAN_ID");
    process.exit(1);
  }

  const absolutePath = path.isAbsolute(pdfPath) ? pdfPath : path.resolve(process.cwd(), pdfPath);
  const fileBuffer = await fs.readFile(absolutePath);
  const fileName = path.basename(absolutePath);

  const blobName = `${Date.now()}-${fileName}`;
  const blockBlobClient = blobContainerClient.getBlockBlobClient(blobName);
  const searchId = makeSearchId(planId, fileName, blobName);
  await blockBlobClient.uploadData(fileBuffer, {
    blobHTTPHeaders: { blobContentType: "application/pdf" },
    metadata: {
      planid: planId,
      originalfilename: fileName,
      searchid: searchId,
    },
  });

  console.log(
    JSON.stringify(
      {
        status: "ok",
        blobName,
        blobUrl: blockBlobClient.url,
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


