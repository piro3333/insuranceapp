#!/usr/bin/env ts-node
/**
 * Pre-chunk PDFs and upload each chunk as a separate document
 * 
 * This approach is more reliable than Azure's built-in skillset chunking
 * and gives us full control over chunk size and overlap.
 * 
 * Usage:
 *   npm run chunk:upload -- ~/Downloads/WVInsurDocs WV
 *   npm run chunk:upload -- ~/Downloads/WVInsurDocs WV --dry-run
 */

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { BlobServiceClient, ContainerClient } from "@azure/storage-blob";
import { SearchClient, AzureKeyCredential, SearchIndexClient } from "@azure/search-documents";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfjsLib = require("pdfjs-dist/legacy/build/pdf.js");

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = process.env.AZURE_STORAGE_CONTAINER || "insurance-pdfs";
const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const INDEX_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEX || "insurance-chunks";

// Chunking settings
const CHUNK_SIZE = 1500; // characters (~375 tokens)
const CHUNK_OVERLAP = 200; // overlap for context continuity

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
  DC: "District of Columbia",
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
// Text Chunking
// ─────────────────────────────────────────────────────────────────────────────

interface TextChunk {
  content: string;
  index: number;
  startChar: number;
  endChar: number;
}

function chunkText(text: string, chunkSize: number, overlap: number): TextChunk[] {
  const chunks: TextChunk[] = [];
  
  // Clean the text
  const cleanText = text
    .replace(/\r\n/g, "\n")
    .replace(/\s+/g, " ")
    .trim();

  if (cleanText.length === 0) {
    return [];
  }

  let startChar = 0;
  let chunkIndex = 0;

  while (startChar < cleanText.length) {
    let endChar = Math.min(startChar + chunkSize, cleanText.length);

    // Try to break at sentence/paragraph boundary
    if (endChar < cleanText.length) {
      const searchStart = Math.max(startChar + chunkSize - 200, startChar);
      const searchRegion = cleanText.slice(searchStart, endChar + 100);
      
      // Look for sentence end (.!?) followed by space or newline
      const sentenceEnd = searchRegion.search(/[.!?]\s/);
      if (sentenceEnd > 0) {
        endChar = searchStart + sentenceEnd + 2;
      }
    }

    const chunkContent = cleanText.slice(startChar, endChar).trim();
    
    if (chunkContent.length > 0) {
      chunks.push({
        content: chunkContent,
        index: chunkIndex,
        startChar,
        endChar,
      });
      chunkIndex++;
    }

    // Move to next chunk with overlap
    startChar = endChar - overlap;
    if (startChar >= cleanText.length - overlap) {
      break;
    }
  }

  return chunks;
}

// ─────────────────────────────────────────────────────────────────────────────
// PDF Processing
// ─────────────────────────────────────────────────────────────────────────────

async function extractPdfText(pdfPath: string): Promise<string> {
  const buffer = await fs.readFile(pdfPath);
  const uint8Array = new Uint8Array(buffer);
  
  const pdf = await pdfjsLib.getDocument({ data: uint8Array, useSystemFonts: true }).promise;
  const pageTexts: string[] = [];
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item: any) => item.str || "")
      .join(" ");
    pageTexts.push(pageText);
  }
  
  return pageTexts.join("\n\n");
}

function derivePlanId(fileName: string, stateCode: string): string {
  const baseName = fileName.replace(/\.[^.]+$/, "");
  return `${stateCode}_${baseName}`;
}

function generateChunkId(planId: string, chunkIndex: number, content: string): string {
  const hash = crypto.createHash("sha1").update(content).digest("hex").slice(0, 8);
  return `${planId.toLowerCase().replace(/[^a-z0-9]/g, "-")}-chunk-${chunkIndex}-${hash}`;
}

async function getPdfFiles(dirPath: string): Promise<string[]> {
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".pdf"))
    .map((e) => e.name)
    .sort();
}

// ─────────────────────────────────────────────────────────────────────────────
// Index Management
// ─────────────────────────────────────────────────────────────────────────────

async function ensureIndex(indexClient: SearchIndexClient): Promise<void> {
  const indexDef: any = {
    name: INDEX_NAME,
    fields: [
      { name: "id", type: "Edm.String", key: true, searchable: false, filterable: false },
      { name: "content", type: "Edm.String", searchable: true, filterable: false, analyzerName: "en.microsoft" },
      { name: "chunk_index", type: "Edm.Int32", searchable: false, filterable: true, sortable: true },
      { name: "source_filename", type: "Edm.String", searchable: true, filterable: true, facetable: true },
      { name: "source_path", type: "Edm.String", searchable: false, filterable: true },
      { name: "plan_id", type: "Edm.String", searchable: false, filterable: true, facetable: true },
      { name: "state_code", type: "Edm.String", searchable: false, filterable: true, facetable: true },
      { name: "state_name", type: "Edm.String", searchable: false, filterable: true, facetable: true },
      { name: "total_chunks", type: "Edm.Int32", searchable: false, filterable: true },
    ],
  };

  try {
    await indexClient.createOrUpdateIndex(indexDef);
  } catch (err: any) {
    if (err.statusCode !== 400 || !err.message?.includes("cannot be deleted")) {
      throw err;
    }
    // Index exists with different schema, that's fine
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const filteredArgs = args.filter((a) => !a.startsWith("--"));
  
  const [sourceDir, stateCode] = filteredArgs;

  if (!sourceDir || !stateCode) {
    console.log(`
${colors.bright}Insurance Document Chunker & Uploader${colors.reset}

${colors.cyan}Usage:${colors.reset}
  npm run chunk:upload -- <source_directory> <state_code> [--dry-run]

${colors.cyan}Examples:${colors.reset}
  npm run chunk:upload -- ~/Downloads/WVInsurDocs WV
  npm run chunk:upload -- ~/Downloads/WVInsurDocs WV --dry-run
`);
    process.exit(1);
  }

  const normalizedState = stateCode.toUpperCase();
  const stateName = STATE_NAMES[normalizedState] || normalizedState;

  // Resolve source directory
  const resolvedDir = sourceDir.startsWith("~")
    ? path.join(process.env.HOME || "", sourceDir.slice(1))
    : path.isAbsolute(sourceDir)
    ? sourceDir
    : path.resolve(process.cwd(), sourceDir);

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

  const pdfFiles = await getPdfFiles(resolvedDir);
  if (pdfFiles.length === 0) {
    log.warn(`No PDF files found in: ${resolvedDir}`);
    process.exit(0);
  }

  log.header(`📄 Chunk & Upload: ${stateName} (${normalizedState})`);
  log.info(`Source: ${resolvedDir}`);
  log.info(`Index: ${INDEX_NAME}`);
  log.info(`Files: ${pdfFiles.length} PDFs`);
  log.info(`Chunk size: ${CHUNK_SIZE} chars (~${Math.round(CHUNK_SIZE / 4)} tokens)`);
  log.info(`Overlap: ${CHUNK_OVERLAP} chars`);
  
  if (dryRun) {
    console.log(`\n${colors.yellow}${colors.bright}DRY RUN MODE${colors.reset}\n`);
  }

  // Initialize clients
  const blobServiceClient = BlobServiceClient.fromConnectionString(AZURE_STORAGE_CONNECTION_STRING);
  const containerClient = blobServiceClient.getContainerClient(AZURE_STORAGE_CONTAINER);
  const indexClient = new SearchIndexClient(AZURE_SEARCH_ENDPOINT, new AzureKeyCredential(AZURE_SEARCH_API_KEY));
  const searchClient = new SearchClient(AZURE_SEARCH_ENDPOINT, INDEX_NAME, new AzureKeyCredential(AZURE_SEARCH_API_KEY));

  if (!dryRun) {
    await ensureIndex(indexClient);
    const containerExists = await containerClient.exists();
    if (!containerExists) {
      await containerClient.create();
    }
  }

  console.log(`\n${colors.dim}─────────────────────────────────────────────────────────${colors.reset}\n`);

  let totalChunks = 0;
  let totalFiles = 0;
  let failedFiles: string[] = [];
  const startTime = Date.now();

  for (let i = 0; i < pdfFiles.length; i++) {
    const fileName = pdfFiles[i];
    const filePath = path.join(resolvedDir, fileName);
    const progress = `[${String(i + 1).padStart(2)}/${pdfFiles.length}]`;
    const planId = derivePlanId(fileName, normalizedState);

    try {
      // Extract text from PDF
      const text = await extractPdfText(filePath);
      
      if (!text || text.trim().length === 0) {
        log.warn(`${progress} ${fileName} - No text extracted`);
        continue;
      }

      // Chunk the text
      const chunks = chunkText(text, CHUNK_SIZE, CHUNK_OVERLAP);
      
      console.log(`${colors.dim}${progress}${colors.reset} ${colors.green}✓${colors.reset} ${fileName} → ${colors.cyan}${chunks.length}${colors.reset} chunks`);

      if (!dryRun && chunks.length > 0) {
        // Upload original PDF to blob (if not already there)
        const blobName = `states/${normalizedState}/${fileName}`;
        const blobClient = containerClient.getBlockBlobClient(blobName);
        const blobExists = await blobClient.exists();
        
        if (!blobExists) {
          const fileBuffer = await fs.readFile(filePath);
          await blobClient.uploadData(fileBuffer, {
            blobHTTPHeaders: { blobContentType: "application/pdf" },
            metadata: {
              planid: planId,
              statecode: normalizedState,
              statename: stateName,
            },
          });
        }

        // Upload chunks to search index
        const documents = chunks.map((chunk) => ({
          id: generateChunkId(planId, chunk.index, chunk.content),
          content: chunk.content,
          chunk_index: chunk.index,
          source_filename: fileName,
          source_path: blobClient.url,
          plan_id: planId,
          state_code: normalizedState,
          state_name: stateName,
          total_chunks: chunks.length,
        }));

        // Upload in batches of 100
        const batchSize = 100;
        for (let j = 0; j < documents.length; j += batchSize) {
          const batch = documents.slice(j, j + batchSize);
          await searchClient.uploadDocuments(batch);
        }
      }

      totalChunks += chunks.length;
      totalFiles++;

    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      log.error(`${progress} ${fileName} - ${error}`);
      failedFiles.push(fileName);
    }
  }

  const elapsed = Date.now() - startTime;

  console.log(`\n${colors.dim}─────────────────────────────────────────────────────────${colors.reset}\n`);
  log.header("📊 Summary");
  
  console.log(`  State:       ${colors.bright}${stateName}${colors.reset} (${normalizedState})`);
  console.log(`  Files:       ${colors.green}${totalFiles}${colors.reset} processed`);
  console.log(`  Chunks:      ${colors.cyan}${totalChunks.toLocaleString()}${colors.reset} created`);
  console.log(`  Avg chunks:  ${totalFiles > 0 ? Math.round(totalChunks / totalFiles) : 0} per file`);
  console.log(`  Duration:    ${colors.dim}${(elapsed / 1000).toFixed(1)}s${colors.reset}`);
  
  if (failedFiles.length > 0) {
    console.log(`  Failed:      ${colors.red}${failedFiles.length}${colors.reset} (${failedFiles.join(", ")})`);
  }

  if (dryRun) {
    console.log(`\n${colors.yellow}This was a dry run. Run without --dry-run to upload.${colors.reset}`);
  } else {
    console.log(`\n${colors.green}${colors.bright}✓ All chunks uploaded to index: ${INDEX_NAME}${colors.reset}`);
  }

  console.log("");
}

main().catch((err) => {
  log.error(err.message || String(err));
  process.exit(1);
});

