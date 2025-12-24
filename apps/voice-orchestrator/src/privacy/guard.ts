/**
 * Privacy Guard Module
 * 
 * Enforces PHI-free logging and derived signal extraction for HIPAA compliance.
 * This module is the central enforcement point for Option 2 (Derived Signal Storage).
 * 
 * Key principles:
 * - No raw audio, transcripts, or free-text is ever persisted
 * - No phone numbers, names, emails, or direct identifiers are stored
 * - Only structured, non-identifying, aggregate-level signals are allowed
 * - All session IDs are hashed (non-reversible)
 * - Timestamps are bucketed to reduce re-identification risk
 */

// ============================================================================
// Environment Flags
// ============================================================================

/**
 * Master toggle for derived signal storage.
 * - true: Extract and persist derived signals (Option 2)
 * - false: Store nothing, fully stateless (Option 1)
 */
export const STORE_DERIVED_SIGNALS = process.env.STORE_DERIVED_SIGNALS === "true";

/**
 * Log level control. Default to "warn" to suppress info-level content.
 * Options: "error" | "warn" | "info"
 */
export const LOG_LEVEL = (process.env.LOG_LEVEL ?? "warn") as "error" | "warn" | "info";

/**
 * Whether to disable request body logging in telemetry.
 * Default: true (safe default)
 */
export const DISABLE_REQUEST_BODY_LOGGING = process.env.DISABLE_REQUEST_BODY_LOGGING !== "false";

// ============================================================================
// PII Redaction
// ============================================================================

/**
 * Patterns to detect and redact PII from log strings.
 * Conservative approach: if in doubt, redact.
 */
const PII_PATTERNS: Array<[RegExp, string]> = [
  // Phone numbers: +1234567890, (123) 456-7890, 123-456-7890, etc.
  [/\+?1?[-.\s]?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g, "[PHONE_REDACTED]"],
  // SSN patterns: 123-45-6789
  [/\b\d{3}[-.\s]?\d{2}[-.\s]?\d{4}\b/g, "[SSN_REDACTED]"],
  // Email addresses
  [/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL_REDACTED]"],
  // Names after common prefixes (best effort)
  [/\b(my name is|i'm|i am|this is)\s+[A-Z][a-z]+(\s+[A-Z][a-z]+)?/gi, "[NAME_MENTION_REDACTED]"],
  // DOB patterns
  [/\b(born|birthday|dob|date of birth)[:\s]+\d{1,2}[-\/]\d{1,2}[-\/]\d{2,4}/gi, "[DOB_REDACTED]"],
  // ACS rawId phone format (4:+1234567890)
  [/4:\+?\d{10,15}/g, "[ACS_PHONE_REDACTED]"],
  // General rawId with phone
  [/"?rawId"?\s*[:\s]+\s*"?\+?\d{10,15}"?/gi, "[RAWID_REDACTED]"],
  // Phone number in JSON
  [/"?phoneNumber"?\s*:\s*"?\+?\d{10,15}"?/gi, "[PHONE_JSON_REDACTED]"],
];

/**
 * Redact PII from log strings.
 * Applies all PII patterns and replaces matches with safe placeholders.
 */
export function redact(input: string): string {
  if (!input) return input;
  let output = input;
  for (const [pattern, replacement] of PII_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

/**
 * Redact PII from objects (for JSON.stringify scenarios).
 * Recursively processes objects and redacts known PII field names.
 */
export function redactObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "string") return redact(obj);
  if (typeof obj === "number" || typeof obj === "boolean") return obj;
  if (Array.isArray(obj)) return obj.map(redactObject);
  if (typeof obj === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      // Redact known PII fields entirely
      const lowerKey = key.toLowerCase();
      if (/phone|rawid|caller|callee|from|to|identifier|number/.test(lowerKey)) {
        result[key] = "[REDACTED]";
      } else if (/text|speech|transcript|question|content|answer|message/.test(lowerKey)) {
        result[key] = "[CONTENT_REDACTED]";
      } else if (/email|ssn|dob|birthdate|address/.test(lowerKey)) {
        result[key] = "[PII_REDACTED]";
      } else {
        result[key] = redactObject(value);
      }
    }
    return result;
  }
  return obj;
}

// ============================================================================
// Safe Logging
// ============================================================================

type LogContext = {
  info: (msg: string) => void;
  warn: (msg: string) => void;
  error: (msg: string) => void;
};

const LOG_LEVELS = { error: 0, warn: 1, info: 2 } as const;

/**
 * Safe logger wrapper that respects LOG_LEVEL and applies redaction.
 * Use this instead of direct context.info/warn/error calls for any
 * message that might contain user data.
 */
export function safeLog(
  context: LogContext,
  level: "info" | "warn" | "error",
  message: string
): void {
  const configuredLevel = LOG_LEVELS[LOG_LEVEL] ?? 1;
  const messageLevel = LOG_LEVELS[level];

  if (messageLevel <= configuredLevel) {
    context[level](redact(message));
  }
}

// ============================================================================
// Derived Signal Types
// ============================================================================

/**
 * DerivedSignal - The ONLY data structure that may be persisted under Option 2.
 * 
 * Design principles:
 * - No free text of any kind
 * - No direct identifiers (phone, name, email, SSN)
 * - No indirect identifiers that enable re-identification
 * - All fields are categorical or coarse numeric
 * - Timestamp granularity: hour only (or day for extra safety)
 * - No joinable keys to external systems
 */
export interface DerivedSignal {
  // === REQUIRED FIELDS ===

  /**
   * Non-reversible hash of callConnectionId.
   * Format: "sess_" + base36(hash)
   * Cannot be joined back to ACS logs without the original ID.
   */
  session_id: string;

  /**
   * Timestamp rounded to the HOUR.
   * Example: "2025-01-15T14:00:00Z"
   * NEVER stores minutes, seconds, or milliseconds.
   */
  timestamp_hour: string;

  /**
   * Call duration in seconds, rounded to nearest 10s.
   * Example: 120 (not 127)
   */
  duration_sec: number;

  /**
   * Primary reason for the call, classified from conversation.
   * Derived by classifier, not stored as raw text.
   */
  intent_category: IntentCategory;

  /**
   * Urgency level inferred from conversation.
   */
  urgency: "routine" | "elevated" | "urgent";

  /**
   * Where we recommended care (if applicable).
   */
  care_setting: CareSetting;

  /**
   * Whether any clinical red flags were detected.
   * This is a BOOLEAN only, not the condition itself.
   */
  red_flag_detected: boolean;

  /**
   * Confidence of the intent classification (0.0 - 1.0).
   */
  confidence: number;

  /**
   * How the call ended.
   */
  outcome: CallOutcome;

  /**
   * Number of conversation turns.
   */
  turn_count: number;

  // === OPTIONAL FIELDS (borderline, include only if necessary) ===

  /**
   * Age bucket derived from voice or explicit mention.
   * Wide buckets reduce re-identification risk.
   * Default: null (not collected unless explicitly enabled)
   */
  age_bucket?: "under_18" | "18_39" | "40_64" | "65_plus" | null;

  /**
   * Insurance category if mentioned.
   * Do NOT store plan ID or carrier name.
   * Default: null (not collected unless explicitly enabled)
   */
  insurance_category?: "commercial" | "medicare" | "medicaid" | "uninsured" | null;
}

export type IntentCategory =
  | "coverage_inquiry"
  | "claims_status"
  | "provider_search"
  | "cost_estimate"
  | "authorization"
  | "pharmacy_benefits"
  | "billing_dispute"
  | "general_navigation"
  | "unclassified";

export type CareSetting =
  | "self_service"
  | "telehealth"
  | "primary_care"
  | "specialist"
  | "urgent_care"
  | "emergency"
  | "not_applicable";

export type CallOutcome =
  | "completed_satisfied"
  | "booking_handoff"
  | "live_agent_transfer"
  | "user_hangup"
  | "timeout"
  | "error";

// ============================================================================
// Signal Extraction
// ============================================================================

/**
 * Simple hash function for session ID anonymization.
 * Non-reversible - cannot recover original callConnectionId.
 */
function hashString(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    const char = input.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  return `sess_${Math.abs(hash).toString(36)}`;
}

/**
 * Bucket timestamp to hour granularity.
 * Removes minutes, seconds, milliseconds to reduce precision.
 */
function bucketToHour(timestamp: Date): string {
  const bucketed = new Date(timestamp);
  bucketed.setMinutes(0, 0, 0);
  return bucketed.toISOString();
}

/**
 * Round duration to nearest 10 seconds.
 * Reduces precision to prevent timing-based identification.
 */
function roundDuration(ms: number): number {
  const seconds = Math.round(ms / 1000);
  return Math.round(seconds / 10) * 10;
}

/**
 * Intent classification patterns.
 * Simple keyword-based for MVP; replace with ML classifier later.
 */
const INTENT_PATTERNS: Array<{ pattern: RegExp; intent: IntentCategory; confidence: number }> = [
  { pattern: /\b(covered|coverage|cover|plan cover|does.+cover|is.+covered)\b/i, intent: "coverage_inquiry", confidence: 0.8 },
  { pattern: /\b(claim|claims|claim status|where.+claim|my claim)\b/i, intent: "claims_status", confidence: 0.85 },
  { pattern: /\b(find.+doctor|doctor near|provider|specialist|in.?network)\b/i, intent: "provider_search", confidence: 0.8 },
  { pattern: /\b(cost|how much|price|estimate|copay|deductible|out.of.pocket)\b/i, intent: "cost_estimate", confidence: 0.75 },
  { pattern: /\b(prior auth|authorization|pre.?approval|approval)\b/i, intent: "authorization", confidence: 0.85 },
  { pattern: /\b(prescription|pharmacy|medication|drug|rx|refill)\b/i, intent: "pharmacy_benefits", confidence: 0.8 },
  { pattern: /\b(bill|billing|charge|charged|payment|owe)\b/i, intent: "billing_dispute", confidence: 0.75 },
  { pattern: /\b(how do i|where do i|help|navigate|portal|website|app)\b/i, intent: "general_navigation", confidence: 0.6 },
];

/**
 * Urgency detection patterns.
 */
const URGENCY_PATTERNS: Array<{ pattern: RegExp; urgency: "elevated" | "urgent" }> = [
  { pattern: /\b(emergency|er|urgent|immediately|right now|asap|critical)\b/i, urgency: "urgent" },
  { pattern: /\b(soon|quickly|today|worried|concerned|pain|hurts)\b/i, urgency: "elevated" },
];

/**
 * Red flag detection patterns (clinical safety).
 * These trigger routing to human or urgent care.
 */
const RED_FLAG_PATTERNS = [
  /\b(chest pain|can't breathe|difficulty breathing|stroke|heart attack)\b/i,
  /\b(suicid|kill myself|end my life|want to die)\b/i,
  /\b(overdose|poisoning|unconscious|passed out)\b/i,
  /\b(severe bleeding|head injury|seizure)\b/i,
];

/**
 * Classify intent from conversation transcripts.
 * This processes the text but NEVER stores it.
 */
function classifyIntent(transcripts: string[]): { intent: IntentCategory; confidence: number } {
  const combined = transcripts.join(" ").toLowerCase();
  
  for (const { pattern, intent, confidence } of INTENT_PATTERNS) {
    if (pattern.test(combined)) {
      return { intent, confidence };
    }
  }
  
  return { intent: "unclassified", confidence: 0.3 };
}

/**
 * Detect urgency level from transcripts.
 */
function detectUrgency(transcripts: string[]): "routine" | "elevated" | "urgent" {
  const combined = transcripts.join(" ").toLowerCase();
  
  for (const { pattern, urgency } of URGENCY_PATTERNS) {
    if (pattern.test(combined)) {
      return urgency;
    }
  }
  
  return "routine";
}

/**
 * Detect clinical red flags.
 */
function detectRedFlags(transcripts: string[]): boolean {
  const combined = transcripts.join(" ").toLowerCase();
  return RED_FLAG_PATTERNS.some((pattern) => pattern.test(combined));
}

/**
 * Map outcome string to CallOutcome type.
 */
function mapOutcome(rawOutcome: string): CallOutcome {
  const lower = rawOutcome.toLowerCase();
  if (lower.includes("goodbye") || lower.includes("thank")) return "completed_satisfied";
  if (lower.includes("book") || lower.includes("transfer")) return "booking_handoff";
  if (lower.includes("agent") || lower.includes("human")) return "live_agent_transfer";
  if (lower.includes("hangup") || lower.includes("disconnect")) return "user_hangup";
  if (lower.includes("timeout") || lower.includes("silent")) return "timeout";
  return "error";
}

/**
 * Extract a derived signal from call data.
 * 
 * This is the core derivation function. It:
 * 1. Takes raw call data as input (transcripts, timing, etc.)
 * 2. Classifies and extracts structured signals
 * 3. Hashes/buckets identifiers
 * 4. Returns ONLY the safe DerivedSignal structure
 * 
 * The raw transcripts are used for classification but NEVER stored.
 * 
 * @param callConnectionId - Raw call connection ID (will be hashed)
 * @param transcripts - Array of user utterances (used for classification, never stored)
 * @param startTime - When the call started
 * @param endTime - When the call ended
 * @param rawOutcome - String describing how the call ended
 * @param turnCount - Number of conversation turns
 * @returns DerivedSignal or null if STORE_DERIVED_SIGNALS is false
 */
export function extractDerivedSignal(
  callConnectionId: string,
  transcripts: string[],
  startTime: Date,
  endTime: Date,
  rawOutcome: string,
  turnCount: number
): DerivedSignal | null {
  // Immediate exit if storage is disabled (Option 1)
  if (!STORE_DERIVED_SIGNALS) {
    return null;
  }

  // Hash the connection ID (non-reversible)
  const sessionId = hashString(callConnectionId);

  // Bucket timestamp to hour
  const timestampHour = bucketToHour(endTime);

  // Calculate and round duration
  const durationMs = endTime.getTime() - startTime.getTime();
  const durationSec = roundDuration(durationMs);

  // Classify intent (uses transcripts but doesn't store them)
  const { intent, confidence } = classifyIntent(transcripts);

  // Detect urgency
  const urgency = detectUrgency(transcripts);

  // Detect red flags
  const redFlagDetected = detectRedFlags(transcripts);

  // Map outcome
  const outcome = mapOutcome(rawOutcome);

  // Determine care setting based on urgency and red flags
  let careSetting: CareSetting = "not_applicable";
  if (redFlagDetected || urgency === "urgent") {
    careSetting = "emergency";
  } else if (urgency === "elevated") {
    careSetting = "urgent_care";
  } else if (intent === "provider_search") {
    careSetting = "primary_care";
  }

  // Construct the derived signal (no raw data included)
  const signal: DerivedSignal = {
    session_id: sessionId,
    timestamp_hour: timestampHour,
    duration_sec: durationSec,
    intent_category: intent,
    urgency,
    care_setting: careSetting,
    red_flag_detected: redFlagDetected,
    confidence,
    outcome,
    turn_count: turnCount,
    // Optional fields default to null (not collected for Phase 1)
    age_bucket: null,
    insurance_category: null,
  };

  return signal;
}

// ============================================================================
// Signal Persistence (Stub)
// ============================================================================

/**
 * Persist a derived signal to storage.
 * 
 * This is a stub implementation. For production, replace with:
 * - Azure Table Storage write
 * - Cosmos DB write
 * - Azure Blob (append to JSONL file)
 * - Or any other HIPAA-appropriate storage
 * 
 * The storage itself does not need special HIPAA protections because
 * DerivedSignal contains no PHI.
 */
export async function persistDerivedSignal(signal: DerivedSignal): Promise<void> {
  if (!STORE_DERIVED_SIGNALS) {
    return; // No-op if storage disabled
  }

  // TODO: Implement actual persistence
  // For now, just log that we would persist (without the actual data for safety)
  console.log(`[privacy/guard] would persist derived signal session_id=${signal.session_id}`);
  
  // Example implementations:
  // 
  // Azure Table Storage:
  // const tableClient = TableClient.fromConnectionString(process.env.STORAGE_CONNECTION_STRING!, "derivedsignals");
  // await tableClient.createEntity({
  //   partitionKey: signal.timestamp_hour.substring(0, 10), // Date as partition
  //   rowKey: signal.session_id,
  //   ...signal,
  // });
  //
  // Azure Blob (JSONL append):
  // const blobClient = containerClient.getAppendBlobClient("signals.jsonl");
  // await blobClient.appendBlock(Buffer.from(JSON.stringify(signal) + "\n"), ...);
}

// ============================================================================
// Exports
// ============================================================================

export default {
  STORE_DERIVED_SIGNALS,
  LOG_LEVEL,
  DISABLE_REQUEST_BODY_LOGGING,
  redact,
  redactObject,
  safeLog,
  extractDerivedSignal,
  persistDerivedSignal,
};

