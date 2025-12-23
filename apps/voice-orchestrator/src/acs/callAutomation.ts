import { CallAutomationClient } from "@azure/communication-call-automation";
import type { HttpRequest } from "@azure/functions";

let cachedClient: CallAutomationClient | null = null;

function normalizeBaseUrl(baseUrl: string): string {
  // Remove trailing slashes to make route concatenation predictable.
  return baseUrl.trim().replace(/\/+$/, "");
}

function inferBaseUrlFromRequest(request: HttpRequest): string | null {
  // Use forwarded headers (Function App behind proxy), fall back to Host.
  const hasArrSsl = Boolean(request.headers.get("x-arr-ssl"));
  const forwardedProto = request.headers.get("x-forwarded-proto");
  const proto = forwardedProto ? forwardedProto : hasArrSsl ? "https" : null;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!host) return null;
  const scheme = proto ?? "https";
  return `${scheme}://${host}`;
}

export function getAcsCallbackUrl(request?: HttpRequest): string {
  const baseUrlRaw = process.env.VOICE_ORCHESTRATOR_BASE_URL ?? process.env.CALLBACK_BASE_URL ?? "";
  const baseUrl = typeof baseUrlRaw === "string" ? normalizeBaseUrl(baseUrlRaw) : "";

  if (baseUrl) {
    return `${baseUrl}/api/acs/callback`;
  }

  if (request) {
    const inferred = inferBaseUrlFromRequest(request);
    if (inferred) return `${normalizeBaseUrl(inferred)}/api/acs/callback`;
  }

  throw new Error("Missing VOICE_ORCHESTRATOR_BASE_URL (or CALLBACK_BASE_URL) environment variable.");
}

export function getCallAutomationClient(): CallAutomationClient {
  if (cachedClient) return cachedClient;

  const connectionString = process.env.ACS_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error("Missing ACS_CONNECTION_STRING environment variable.");
  }

  cachedClient = new CallAutomationClient(connectionString);
  return cachedClient;
}


