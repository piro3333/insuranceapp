/**
 * Sets up Azure AI Search with document chunking for efficient RAG
 * 
 * This creates:
 * 1. A new index with chunk-level storage
 * 2. A skillset that splits PDFs into ~1000 token chunks
 * 3. An indexer that processes and chunks all documents
 * 
 * Usage:
 *   npm run setup:chunked-indexer
 */

import { AzureKeyCredential } from "@azure/core-auth";
import { SearchIndexClient, SearchIndexerClient } from "@azure/search-documents";

const requiredEnv = (k: string) => {
  const v = process.env[k];
  if (!v) throw new Error(`Missing env: ${k}`);
  return v;
};

// ─────────────────────────────────────────────────────────────────────────────
// Configuration
// ─────────────────────────────────────────────────────────────────────────────

const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
const AZURE_STORAGE_CONNECTION_STRING = requiredEnv("AZURE_STORAGE_CONNECTION_STRING");
const AZURE_STORAGE_CONTAINER = requiredEnv("AZURE_STORAGE_CONTAINER");

// Naming (can override via env)
const INDEX_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEX || "insurance-chunks";
const SKILLSET_NAME = process.env.AZURE_SEARCH_SKILLSET || "insurance-chunking-skillset";
const INDEXER_NAME = process.env.AZURE_SEARCH_CHUNKS_INDEXER || "insurance-chunks-indexer";
const DATASOURCE_NAME = process.env.AZURE_SEARCH_DATASOURCE_NAME || "insurance-blob-ds";

// Chunking settings
const CHUNK_SIZE = 2000; // characters (~500 tokens)
const CHUNK_OVERLAP = 200; // overlap for context continuity

const indexClient = new SearchIndexClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

const indexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

// ─────────────────────────────────────────────────────────────────────────────
// Index Definition (stores individual chunks)
// ─────────────────────────────────────────────────────────────────────────────

const chunksIndex: any = {
  name: INDEX_NAME,
  fields: [
    // Unique ID for each chunk
    {
      name: "id",
      type: "Edm.String",
      key: true,
      searchable: false,
      filterable: false,
    },
    // The actual chunk text content
    {
      name: "content",
      type: "Edm.String",
      searchable: true,
      filterable: false,
      analyzerName: "en.microsoft",
    },
    // Chunk ordering (if needed)
    {
      name: "chunk_index",
      type: "Edm.Int32",
      searchable: false,
      filterable: true,
      sortable: true,
    },
    // ─── Source Document Metadata ───
    // Original PDF filename
    {
      name: "source_filename",
      type: "Edm.String",
      searchable: true,
      filterable: true,
      facetable: true,
    },
    // Full blob path
    {
      name: "source_path",
      type: "Edm.String",
      searchable: false,
      filterable: true,
    },
    // Plan ID from metadata
    {
      name: "plan_id",
      type: "Edm.String",
      searchable: false,
      filterable: true,
      facetable: true,
    },
    // State code (WV, TX, etc.)
    {
      name: "state_code",
      type: "Edm.String",
      searchable: false,
      filterable: true,
      facetable: true,
    },
    // State name
    {
      name: "state_name",
      type: "Edm.String",
      searchable: false,
      filterable: true,
      facetable: true,
    },
    // When the source was last modified
    {
      name: "source_last_modified",
      type: "Edm.DateTimeOffset",
      searchable: false,
      filterable: true,
      sortable: true,
    },
  ],
  suggesters: [
    {
      name: "chunk-suggester",
      sourceFields: ["content", "source_filename"],
    },
  ],
  // Enable semantic search if available on your tier
  semantic: {
    configurations: [
      {
        name: "insurance-semantic",
        prioritizedFields: {
          contentFields: [{ fieldName: "content" }],
          titleField: { fieldName: "source_filename" },
        },
      },
    ],
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Skillset Definition (handles chunking)
// ─────────────────────────────────────────────────────────────────────────────

const chunkingSkillset: any = {
  name: SKILLSET_NAME,
  description: "Splits insurance PDFs into searchable chunks",
  skills: [
    {
      odatatype: "#Microsoft.Skills.Text.SplitSkill",
      name: "text-splitter",
      description: "Split document content into chunks",
      context: "/document",
      inputs: [
        {
          name: "text",
          source: "/document/content",
        },
      ],
      outputs: [
        {
          name: "textItems",
          targetName: "chunks",
        },
      ],
      textSplitMode: "pages",
      maximumPageLength: CHUNK_SIZE,
      pageOverlapLength: CHUNK_OVERLAP,
    },
  ],
  // Project each chunk as a separate search document
  indexProjections: {
    selectors: [
      {
        targetIndexName: INDEX_NAME,
        parentKeyFieldName: "source_path",
        sourceContext: "/document/chunks/*",
        mappings: [
          { name: "content", source: "/document/chunks/*" },
          { name: "source_filename", source: "/document/metadata_storage_name" },
          { name: "source_path", source: "/document/metadata_storage_path" },
          { name: "plan_id", source: "/document/metadata_planid" },
          { name: "state_code", source: "/document/metadata_statecode" },
          { name: "state_name", source: "/document/metadata_statename" },
          { name: "source_last_modified", source: "/document/metadata_storage_last_modified" },
        ],
      },
    ],
    parameters: {
      projectionMode: "generatedKeyAsId",
    },
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Indexer Definition
// ─────────────────────────────────────────────────────────────────────────────

const chunksIndexer: any = {
  name: INDEXER_NAME,
  dataSourceName: DATASOURCE_NAME,
  targetIndexName: INDEX_NAME,
  skillsetName: SKILLSET_NAME,
  parameters: {
    configuration: {
      dataToExtract: "contentAndMetadata",
      parsingMode: "default",
      failOnUnsupportedContentType: false,
      indexedFileNameExtensions: ".pdf",
      // Handle large files - extract metadata only if content extraction fails
      indexStorageMetadataOnlyForOversizedDocuments: true,
    },
  },
  fieldMappings: [],
  outputFieldMappings: [],
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Setup
// ─────────────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🔧 Setting up chunked indexer for insurance documents...\n");

  // 1. Create/update data source
  console.log(`📦 Creating data source: ${DATASOURCE_NAME}`);
  await indexerClient.createOrUpdateDataSourceConnection({
    name: DATASOURCE_NAME,
    type: "azureblob",
    connectionString: AZURE_STORAGE_CONNECTION_STRING,
    container: { name: AZURE_STORAGE_CONTAINER },
    description: "Insurance plan PDFs organized by state",
  });
  console.log("   ✓ Data source ready\n");

  // 2. Create/update index
  console.log(`📑 Creating chunks index: ${INDEX_NAME}`);
  try {
    await indexClient.createOrUpdateIndex(chunksIndex);
    console.log("   ✓ Index ready\n");
  } catch (err: any) {
    if (err.statusCode === 400 && err.message?.includes("semantic")) {
      // Semantic search not available, try without it
      console.log("   ⚠ Semantic search not available, creating basic index");
      delete chunksIndex.semantic;
      await indexClient.createOrUpdateIndex(chunksIndex);
      console.log("   ✓ Index ready (without semantic)\n");
    } else {
      throw err;
    }
  }

  // 3. Create/update skillset
  console.log(`🧠 Creating skillset: ${SKILLSET_NAME}`);
  await indexerClient.createOrUpdateSkillset(chunkingSkillset);
  console.log(`   ✓ Skillset ready (chunk size: ${CHUNK_SIZE} chars, overlap: ${CHUNK_OVERLAP})\n`);

  // 4. Create/update indexer
  console.log(`🔄 Creating indexer: ${INDEXER_NAME}`);
  await indexerClient.createOrUpdateIndexer(chunksIndexer);
  console.log("   ✓ Indexer ready\n");

  // 5. Run the indexer
  console.log("🚀 Starting indexer run...");
  await indexerClient.runIndexer(INDEXER_NAME);
  console.log("   ✓ Indexer started\n");

  // Summary
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("✅ Setup complete!\n");
  console.log(`   Index:     ${INDEX_NAME}`);
  console.log(`   Skillset:  ${SKILLSET_NAME}`);
  console.log(`   Indexer:   ${INDEXER_NAME}`);
  console.log(`   Container: ${AZURE_STORAGE_CONTAINER}`);
  console.log(`\n   Chunk size: ~${CHUNK_SIZE} chars (~${Math.round(CHUNK_SIZE / 4)} tokens)`);
  console.log(`   Overlap:    ${CHUNK_OVERLAP} chars\n`);
  console.log("📊 Check indexer status:");
  console.log(`   npm run indexer:status\n`);
}

main().catch((err) => {
  console.error("❌ Error:", err.message || err);
  if (err.details) {
    console.error("Details:", JSON.stringify(err.details, null, 2));
  }
  process.exit(1);
});

