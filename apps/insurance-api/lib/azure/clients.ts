import { AzureKeyCredential } from "@azure/core-auth";
import { SearchClient, SearchIndexClient, SearchIndexerClient } from "@azure/search-documents";
import { BlobServiceClient, ContainerClient } from "@azure/storage-blob";
// Note: Blob Storage clients are only used in scripts now
import { Pool } from "pg";

// Centralized Azure and database clients for server and scripts

const requiredEnv = (key: string): string => {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
};

// Azure OpenAI
export const AZURE_OPENAI_ENDPOINT = requiredEnv("AZURE_OPENAI_ENDPOINT");
export const AZURE_OPENAI_API_KEY = requiredEnv("AZURE_OPENAI_API_KEY");
export const AZURE_OPENAI_DEPLOYMENT = requiredEnv("AZURE_OPENAI_DEPLOYMENT");
export const AZURE_OPENAI_API_VERSION = process.env["AZURE_OPENAI_API_VERSION"] ?? "2024-08-01-preview";

// Azure Cognitive Search
export const AZURE_SEARCH_ENDPOINT = requiredEnv("AZURE_SEARCH_ENDPOINT");
export const AZURE_SEARCH_API_KEY = requiredEnv("AZURE_SEARCH_API_KEY");
export const AZURE_SEARCH_INDEX_NAME = requiredEnv("AZURE_SEARCH_INDEX_NAME");
export const searchClient = new SearchClient(
  AZURE_SEARCH_ENDPOINT,
  AZURE_SEARCH_INDEX_NAME,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);
export const searchIndexClient = new SearchIndexClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);
export const searchIndexerClient = new SearchIndexerClient(
  AZURE_SEARCH_ENDPOINT,
  new AzureKeyCredential(AZURE_SEARCH_API_KEY)
);

let blobContainerClient: ContainerClient | null = null;
let blobContainerName: string | null = null;

function ensureBlobContainerClient(): ContainerClient {
  if (blobContainerClient) return blobContainerClient;
  const connectionString = process.env.AZURE_STORAGE_CONNECTION_STRING;
  const containerName = process.env.AZURE_STORAGE_CONTAINER;
  if (!connectionString || !containerName) {
    throw new Error("Missing Azure storage configuration. Set AZURE_STORAGE_CONNECTION_STRING and AZURE_STORAGE_CONTAINER.");
  }
  const serviceClient = BlobServiceClient.fromConnectionString(connectionString);
  blobContainerClient = serviceClient.getContainerClient(containerName);
  blobContainerName = containerName;
  return blobContainerClient;
}

function resolveBlobName(blobUrlOrPath: string): string {
  let blobPath = blobUrlOrPath;
  try {
    const parsed = new URL(blobUrlOrPath);
    blobPath = decodeURIComponent(parsed.pathname.replace(/^\/+/, ""));
  } catch {
    blobPath = blobUrlOrPath.replace(/^\/+/, "");
  }
  if (blobContainerName && blobPath.startsWith(`${blobContainerName}/`)) {
    blobPath = blobPath.slice(blobContainerName.length + 1);
  }
  return blobPath;
}

export async function fetchBlobMetadata(blobUrlOrPath: string): Promise<Record<string, string>> {
  try {
    const container = ensureBlobContainerClient();
    const blobName = resolveBlobName(blobUrlOrPath);
    const blobClient = container.getBlobClient(blobName);
    const properties = await blobClient.getProperties();
    return properties.metadata ?? {};
  } catch (err) {
    console.warn("fetchBlobMetadata failed", err);
    return {};
  }
}

// Azure Blob Storage moved to scripts to avoid API import-time env requirements

// Postgres (for API usage)
export const DATABASE_URL = requiredEnv("DATABASE_URL");
export const pgPool = new Pool({
  connectionString: DATABASE_URL,
  connectionTimeoutMillis: Number(process.env.PG_CONNECT_TIMEOUT_MS ?? 5000),
  idleTimeoutMillis: Number(process.env.PG_IDLE_TIMEOUT_MS ?? 10000),
  ssl: { rejectUnauthorized: false },
});

// Helper: get embeddings for a single string using the configured deployment
export async function getEmbeddingVector(text: string): Promise<number[]> {
  const url = `${AZURE_OPENAI_ENDPOINT}/openai/deployments/${AZURE_OPENAI_DEPLOYMENT}/embeddings?api-version=${AZURE_OPENAI_API_VERSION}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": AZURE_OPENAI_API_KEY,
    },
    body: JSON.stringify({ input: text }),
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Embeddings error: ${res.status} ${msg}`);
  }
  const data: any = await res.json();
  const first = data?.data?.[0];
  if (!first?.embedding) throw new Error("Failed to get embedding");
  return first.embedding as number[];
}

export async function chatCompletion(messages: Array<{ role: "system" | "user" | "assistant"; content: string }>, temperature = 0.2): Promise<string> {
  const url = `${AZURE_OPENAI_ENDPOINT}/openai/deployments/${AZURE_OPENAI_DEPLOYMENT}/chat/completions?api-version=${AZURE_OPENAI_API_VERSION}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": AZURE_OPENAI_API_KEY,
    },
    body: JSON.stringify({ messages, temperature }),
  });
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Chat error: ${res.status} ${msg}`);
  }
  const data: any = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}


