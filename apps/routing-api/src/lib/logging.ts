/**
 * Structured Logging for Routing API
 *
 * Logging discipline:
 * - Do NOT log user content, transcripts, symptoms, or PHI
 * - Log only IDs, structured routing outputs, and metadata
 * - Mask sensitive fields like full ZIP codes
 *
 * This module provides type-safe logging helpers that enforce these rules.
 */

import { InvocationContext } from "@azure/functions";

/**
 * Safe log data for routing requests (non-emergency only)
 */
export interface RoutingLogData {
  /** Request ID for correlation */
  requestId: string;
  /** Tenant ID */
  tenantId: string;
  /** Masked ZIP (first 3 digits only) */
  zipPrefix: string;
  /** Symptom bucket */
  bucket: string;
  /** Number of destinations returned */
  destinationCount: number;
  /** Service lines of returned destinations */
  serviceLines: string[];
  /** Duration in milliseconds */
  durationMs: number;
}

/**
 * Safe log data for safety interrupt events
 */
export interface SafetyInterruptLogData {
  /** Request ID for correlation */
  requestId: string;
  /** Tenant ID */
  tenantId: string;
  /** Masked ZIP (first 3 digits only) */
  zipPrefix: string;
  /** What triggered the interrupt */
  triggerReason: "user_marked_emergency" | "red_flag" | "both";
  /** Duration in milliseconds */
  durationMs: number;
}

/**
 * Log a successful routing resolution (non-emergency only)
 */
export function logRoutingRequest(
  context: InvocationContext,
  data: RoutingLogData
): void {
  // NOTE: No PHI, symptoms, or user content logged
  context.info(
    `[routing] resolve request_id=${data.requestId} tenant_id=${data.tenantId} ` +
      `zip_prefix=${data.zipPrefix} bucket=${data.bucket} ` +
      `destination_count=${data.destinationCount} service_lines=${data.serviceLines.join(",")} ` +
      `duration_ms=${data.durationMs}`
  );
}

/**
 * Log a safety interrupt event
 *
 * NOTE: We log the trigger type for analytics (are users marking emergency?
 * are we detecting red flags correctly?) but NEVER log symptoms or content.
 */
export function logSafetyInterrupt(
  context: InvocationContext,
  data: SafetyInterruptLogData
): void {
  context.info(
    `[routing] safety_interrupt request_id=${data.requestId} tenant_id=${data.tenantId} ` +
      `zip_prefix=${data.zipPrefix} trigger=${data.triggerReason} duration_ms=${data.durationMs}`
  );
}

/**
 * Log a routing error (no sensitive data)
 */
export function logRoutingError(
  context: InvocationContext,
  requestId: string,
  error: string
): void {
  context.error(`[routing] error request_id=${requestId} error=${error}`);
}

/**
 * Mask a ZIP code for logging (show only first 3 digits)
 */
export function maskZip(zip: string): string {
  const clean = zip.replace(/\D/g, "");
  return clean.length >= 3 ? `${clean.slice(0, 3)}**` : "***";
}

/**
 * Generate a request ID for correlation
 */
export function generateRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
