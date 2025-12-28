#!/usr/bin/env ts-node
/**
 * Batch upload insurance documents for a specific state
 * 
 * Usage:
 *   npm run upload:state -- /path/to/docs STATE_CODE [--dry-run]
 * 
 * Example:
 *   npm run upload:state -- ~/Downloads/WVInsurDocs WV
 *   npm run upload:state -- ~/Downloads/WVInsurDocs WV --dry-run
 */

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { BlobServiceClient, ContainerClient } from "@azure/storage-blob";

// ─────────────────────────────────────────────────────────────────────────────
// Config
// ─────────────────────────────────────────────────────────────────────────────

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = process.env.AZURE_STORAGE_CONTAINER || "insurance-pdfs";

// State code to full name mapping
const STATE_NAMES: Record<string, string> = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California",
  CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa",
  KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri",
  MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio",
  OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  DC: "District of Columbia", PR: "Puerto Rico", VI: "Virgin Islands", GU: "Guam",
};

// ─────────────────────────────────────────────────────────────────────────────
// CLI styling
// ─────────────────────────────────────────────────────────────────────────────

const colors = {
  reset: "\x1b[0m",
  bright: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
};

const log = {
  info: (msg: string) => console.log(`${colors.cyan}ℹ${colors.reset} ${msg}`),
  success: (msg: string) => console.log(`${colors.green}✓${colors.reset} ${msg}`),
  warn: (msg: string) => console.log(`${colors.yellow}⚠${colors.reset} ${msg}`),
  error: (msg: string) => console.log(`${colors.red}✗${colors.reset} ${msg}`),
  header: (msg: string) => console.log(`\n${colors.bright}${colors.blue}${msg}${colors.reset}\n`),
  dim: (msg: string) => console.log(`${colors.dim}  ${msg}${colors.reset}`),
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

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

function derivePlanId(fileName: string, stateCode: string): string {
  // Remove extension and clean up
  const baseName = fileName.replace(/\.[^.]+$/, "");
  // Prefix with state code to ensure uniqueness across states
  return `${stateCode}_${baseName}`;
}

async function getPdfFiles(dirPath: string): Promise<string[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".pdf"))
    .map((e) => e.name)
    .sort();
}

async function ensureContainerExists(containerClient: ContainerClient): Promise<void> {
  const exists = await containerClient.exists();
  if (!exists) {
    await containerClient.create();
    log.success(`Created container: ${AZURE_STORAGE_CONTAINER}`);
  }
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60000);
  const secs = Math.round((ms % 60000) / 1000);
  return `${mins}m ${secs}s`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Main upload logic
// ─────────────────────────────────────────────────────────────────────────────

interface UploadResult {
  fileName: string;
  blobName: string;
  blobUrl: string;
  planId: string;
  searchId: string;
  size: number;
  success: boolean;
  error?: string;
}

async function uploadFile(
  containerClient: ContainerClient,
  filePath: string,
  fileName: string,
  stateCode: string,
  dryRun: boolean
): Promise<UploadResult> {
  const fileBuffer = await fs.readFile(filePath);
  const planId = derivePlanId(fileName, stateCode);
  
  // Organize by state: states/WV/filename.pdf
  const blobName = `states/${stateCode}/${Date.now()}-${fileName}`;
  const searchId = makeSearchId(planId, fileName, blobName);

  if (dryRun) {
    return {
      fileName,
      blobName,
      blobUrl: `(dry-run)`,
      planId,
      searchId,
      size: fileBuffer.length,
      success: true,
    };
  }

  const blockBlobClient = containerClient.getBlockBlobClient(blobName);
  await blockBlobClient.uploadData(fileBuffer, {
    blobHTTPHeaders: { blobContentType: "application/pdf" },
    metadata: {
      planid: planId,
      originalfilename: fileName,
      searchid: searchId,
      statecode: stateCode,
      statename: STATE_NAMES[stateCode] || stateCode,
      uploadedAt: new Date().toISOString(),
    },
  });

  return {
    fileName,
    blobName,
    blobUrl: blockBlobClient.url,
    planId,
    searchId,
    size: fileBuffer.length,
    success: true,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// CLI
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const filteredArgs = args.filter((a) => !a.startsWith("--"));
  
  const [sourceDir, stateCode] = filteredArgs;

  if (!sourceDir || !stateCode) {
    console.log(`
${colors.bright}Insurance Document Batch Uploader${colors.reset}

${colors.cyan}Usage:${colors.reset}
  npm run upload:state -- <source_directory> <state_code> [--dry-run]

${colors.cyan}Arguments:${colors.reset}
  source_directory   Path to folder containing PDF files
  state_code         Two-letter state code (e.g., WV, TX, CA)

${colors.cyan}Options:${colors.reset}
  --dry-run          Preview what would be uploaded without actually uploading

${colors.cyan}Examples:${colors.reset}
  npm run upload:state -- ~/Downloads/WVInsurDocs WV
  npm run upload:state -- ~/Downloads/WVInsurDocs WV --dry-run
  npm run upload:state -- /path/to/texas/docs TX

${colors.cyan}Environment:${colors.reset}
  AZURE_STORAGE_CONNECTION_STRING  (required)
  AZURE_STORAGE_CONTAINER          (default: insurance-pdfs)
`);
    process.exit(1);
  }

  // Validate state code
  const normalizedState = stateCode.toUpperCase();
  if (!/^[A-Z]{2}$/.test(normalizedState)) {
    log.error(`Invalid state code: "${stateCode}". Must be a two-letter code (e.g., WV, TX).`);
    process.exit(1);
  }

  const stateName = STATE_NAMES[normalizedState] || normalizedState;

  // Resolve source directory
  const resolvedDir = sourceDir.startsWith("~")
    ? path.join(process.env.HOME || "", sourceDir.slice(1))
    : path.isAbsolute(sourceDir)
    ? sourceDir
    : path.resolve(process.cwd(), sourceDir);

  // Check if directory exists
  try {
    const stat = await fs.stat(resolvedDir);
    if (!stat.isDirectory()) {
      log.error(`Not a directory: ${resolvedDir}`);
      process.exit(1);
    }
  } catch {
    log.error(`Directory not found: ${resolvedDir}`);
    process.exit(1);
  }

  // Get PDF files
  const pdfFiles = await getPdfFiles(resolvedDir);
  if (pdfFiles.length === 0) {
    log.warn(`No PDF files found in: ${resolvedDir}`);
    process.exit(0);
  }

  log.header(`📄 Insurance Document Upload: ${stateName} (${normalizedState})`);
  log.info(`Source: ${resolvedDir}`);
  log.info(`Container: ${AZURE_STORAGE_CONTAINER}`);
  log.info(`Path: states/${normalizedState}/`);
  log.info(`Files: ${pdfFiles.length} PDFs`);
  
  if (dryRun) {
    console.log(`\n${colors.yellow}${colors.bright}DRY RUN MODE${colors.reset} - No files will be uploaded\n`);
  }

  // Initialize Azure client
  const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
  const containerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);

  if (!dryRun) {
    await ensureContainerExists(containerClient);
  }

  // Upload files
  console.log(`\n${colors.dim}─────────────────────────────────────────────────────────${colors.reset}\n`);
  
  const results: UploadResult[] = [];
  const startTime = Date.now();
  let totalBytes = 0;

  for (let i = 0; i < pdfFiles.length; i++) {
    const fileName = pdfFiles[i];
    const filePath = path.join(resolvedDir, fileName);
    const progress = `[${String(i + 1).padStart(2)}/${pdfFiles.length}]`;

    try {
      const result = await uploadFile(containerClient, filePath, fileName, normalizedState, dryRun);
      results.push(result);
      totalBytes += result.size;
      
      const sizeStr = formatBytes(result.size).padStart(8);
      console.log(
        `${colors.dim}${progress}${colors.reset} ${colors.green}✓${colors.reset} ${fileName} ${colors.dim}${sizeStr}${colors.reset}`
      );
      log.dim(`→ ${result.planId}`);
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      results.push({
        fileName,
        blobName: "",
        blobUrl: "",
        planId: "",
        searchId: "",
        size: 0,
        success: false,
        error,
      });
      console.log(`${colors.dim}${progress}${colors.reset} ${colors.red}✗${colors.reset} ${fileName}`);
      log.dim(`  Error: ${error}`);
    }
  }

  // Summary
  const elapsed = Date.now() - startTime;
  const successful = results.filter((r) => r.success).length;
  const failed = results.filter((r) => !r.success).length;

  console.log(`\n${colors.dim}─────────────────────────────────────────────────────────${colors.reset}\n`);
  log.header("📊 Upload Summary");
  
  console.log(`  State:      ${colors.bright}${stateName}${colors.reset} (${normalizedState})`);
  console.log(`  Uploaded:   ${colors.green}${successful}${colors.reset} files`);
  if (failed > 0) {
    console.log(`  Failed:     ${colors.red}${failed}${colors.reset} files`);
  }
  console.log(`  Total size: ${colors.cyan}${formatBytes(totalBytes)}${colors.reset}`);
  console.log(`  Duration:   ${colors.dim}${formatDuration(elapsed)}${colors.reset}`);
  console.log(`  Blob path:  ${colors.dim}states/${normalizedState}/${colors.reset}`);

  if (dryRun) {
    console.log(`\n${colors.yellow}This was a dry run. Run without --dry-run to upload.${colors.reset}`);
  } else if (successful > 0) {
    console.log(`\n${colors.green}${colors.bright}✓ All documents uploaded successfully!${colors.reset}`);
    console.log(`\n${colors.dim}Next steps:${colors.reset}`);
    console.log(`  1. Run indexer: ${colors.cyan}npm run run:indexer${colors.reset}`);
    console.log(`  2. Sync metadata: ${colors.cyan}npm run sync:search-metadata${colors.reset}`);
  }

  console.log("");

  // Exit with error if any failed
  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  log.error(err.message || String(err));
  process.exit(1);
});

