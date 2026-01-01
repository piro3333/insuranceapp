import { eq, and } from "drizzle-orm";
import {
  destinations,
  zipCoverage,
  bucketRules,
  routingPolicies,
  type Destination,
  type BucketRule,
  type RoutingPolicy,
  type ZipOverride,
} from "@openscope/db/schema";
import {
  type SymptomBucket,
  type ServiceLine,
  isValidBucket,
  DEFAULT_FALLBACK_CHAIN,
} from "@openscope/taxonomy";
import type { Database } from "./db";

/**
 * Routing Resolution Engine
 *
 * OpenScope is for NON-EMERGENT navigation only.
 *
 * SAFETY INTERRUPT:
 * If user_marked_emergency OR red_flag is true, routing STOPS immediately.
 * We return a safety message ("go to ER / call 911") and do NOT perform
 * any destination ranking. This is a good-samaritan safety off-ramp,
 * not triage or emergency routing.
 *
 * NORMAL ROUTING:
 * 1. Load bucket rules (tenant-wide, with optional ZIP overrides)
 * 2. Filter by ZIP coverage (determines which destinations are available)
 * 3. Match destinations by service line priority
 * 4. Return ranked destinations
 *
 * KEY CLARIFICATIONS:
 * - Bucket rules are tenant-wide, not per-ZIP
 * - ZIP coverage determines destination availability
 * - Destinations are abstract endpoints, not specific providers
 * - NO emergency/ER routing logic - only safety interrupt
 *
 * All queries are tenant-scoped for isolation.
 */

// =============================================================================
// Types
// =============================================================================

export interface RoutingInput {
  tenantId: string;
  zip: string;
  bucket: SymptomBucket;
  /** User explicitly marked this as an emergency */
  userMarkedEmergency?: boolean;
  /** Symptom engine flagged as red_flag */
  redFlag?: boolean;
  /** Additional context for future extensibility */
  context?: {
    /** Specific condition within bucket (future) */
    condition?: string;
    /** Tags for finer matching (future) */
    tags?: string[];
  };
}

/**
 * Response type discriminator
 */
export type RoutingResponse = SafetyInterruptResponse | RoutingSuccessResponse;

/**
 * Safety Interrupt Response
 *
 * Returned when emergency indicators are detected.
 * Routing is NOT performed - this is a terminal off-ramp.
 */
export interface SafetyInterruptResponse {
  type: "SAFETY_INTERRUPT";
  /** Routing was NOT performed */
  routingPerformed: false;
  /** User-facing safety message */
  message: string;
  /** Clear instructions for the user */
  instructions: string[];
  /** Why the interrupt was triggered */
  explanation: {
    reason: "user_marked_emergency" | "red_flag" | "both";
  };
}

/**
 * Successful Routing Response
 *
 * Returned when routing completes normally (no emergency indicators).
 */
export interface RoutingSuccessResponse {
  type: "ROUTING_SUCCESS";
  /** Routing was performed */
  routingPerformed: true;
  /** Recommended destinations in priority order */
  destinations: ResolvedDestination[];
  /** Full explanation of routing decisions */
  explanation: RoutingExplanation;
}

export interface ResolvedDestination {
  id: string;
  name: string;
  serviceLine: ServiceLine | string;
  phone?: string | null;
  address?: string | null;
  schedulingUrl?: string | null;
  smsTemplate?: string | null;
  /** Whether this destination requires provider selection */
  requiresProviderSelection?: boolean;
  /** Why this destination was selected */
  matchReason: string;
}

export interface RoutingExplanation {
  /** Steps taken in the resolution process */
  steps: ExplanationStep[];
  /** The bucket rule that was applied (if any) */
  appliedBucketRule?: {
    id: string;
    bucket: string;
    preferredServiceLines: string[];
  };
  /** The routing policy used */
  appliedPolicy?: {
    id: string;
    name: string;
    fallbackChain: string[];
  };
  /** ZIP coverage summary */
  zipCoverage: {
    zip: string;
    availableServiceLines: string[];
    totalDestinations: number;
  };
}

export interface ExplanationStep {
  step: number;
  action: string;
  result: string;
  /** Whether this step found destinations */
  matched: boolean;
}

// =============================================================================
// Safety Interrupt Constants
// =============================================================================

/**
 * Default safety interrupt message
 * Tenants can customize this via routing policy
 */
export const DEFAULT_SAFETY_MESSAGE =
  "OpenScope is designed for non-emergency health navigation. " +
  "Based on your response, we recommend seeking immediate medical attention.";

export const DEFAULT_SAFETY_INSTRUCTIONS = [
  "If you are experiencing a medical emergency, call 911 immediately.",
  "Go to your nearest emergency room for immediate evaluation.",
  "If you're unsure, err on the side of caution and seek emergency care.",
];

// =============================================================================
// Main Resolver
// =============================================================================

export async function resolveRouting(
  db: Database,
  input: RoutingInput
): Promise<RoutingResponse> {
  // =========================================================================
  // SAFETY INTERRUPT CHECK - This comes FIRST and is TERMINAL
  // =========================================================================
  if (input.userMarkedEmergency || input.redFlag) {
    const reason: SafetyInterruptResponse["explanation"]["reason"] =
      input.userMarkedEmergency && input.redFlag
        ? "both"
        : input.userMarkedEmergency
          ? "user_marked_emergency"
          : "red_flag";

    // Load tenant's custom safety message if configured
    const policy = await loadRoutingPolicy(db, input.tenantId);
    const customMessage = policy?.safetyInterruptConfig?.message;
    const customInstructions = policy?.safetyInterruptConfig?.instructions;

    return {
      type: "SAFETY_INTERRUPT",
      routingPerformed: false,
      message: customMessage ?? DEFAULT_SAFETY_MESSAGE,
      instructions: customInstructions ?? DEFAULT_SAFETY_INSTRUCTIONS,
      explanation: { reason },
    };
  }

  // =========================================================================
  // NORMAL ROUTING - Only runs if NO emergency indicators
  // =========================================================================

  const steps: ExplanationStep[] = [];
  let stepNum = 1;

  // Validate input
  if (!isValidBucket(input.bucket)) {
    throw new Error(`Invalid bucket: ${input.bucket}`);
  }

  // Normalize ZIP (5 digits only)
  const zip = input.zip.replace(/\D/g, "").slice(0, 5);
  if (zip.length !== 5) {
    throw new Error("ZIP code must be 5 digits");
  }

  // Step 1: Load tenant's routing policy
  const policy = await loadRoutingPolicy(db, input.tenantId);

  steps.push({
    step: stepNum++,
    action: "Load routing policy",
    result: policy
      ? `Using policy: ${policy.name}`
      : "Using default fallback chain",
    matched: Boolean(policy),
  });

  // Step 2: Load available destinations for this ZIP
  const availableDestinations = await loadAvailableDestinations(
    db,
    input.tenantId,
    zip
  );

  const availableServiceLines = [
    ...new Set(availableDestinations.map((d) => d.serviceLine)),
  ];

  steps.push({
    step: stepNum++,
    action: "Load ZIP coverage",
    result: `Found ${availableDestinations.length} destinations covering ZIP ${zip.slice(0, 3)}** (service lines: ${availableServiceLines.join(", ") || "none"})`,
    matched: availableDestinations.length > 0,
  });

  // Default fallback chain (non-emergent only - no ED)
  const fallbackChain: string[] =
    (policy?.defaultFallbackChain as string[]) ?? DEFAULT_FALLBACK_CHAIN;

  // Step 3: Load bucket rules
  const bucketRule = await loadBucketRule(db, input.tenantId, input.bucket, zip);
  let preferredServiceLines: string[] = fallbackChain;

  if (bucketRule) {
    preferredServiceLines = bucketRule.preferredServiceLines as string[];

    // Check for ZIP-specific overrides
    const zipOverride = findZipOverride(
      bucketRule.zipOverrides as ZipOverride[],
      zip
    );
    if (zipOverride?.preferredServiceLines) {
      preferredServiceLines = zipOverride.preferredServiceLines;
    }

    steps.push({
      step: stepNum++,
      action: "Apply bucket rule",
      result: `Bucket "${input.bucket}" prefers: ${preferredServiceLines.join(" → ")}`,
      matched: true,
    });
  } else {
    steps.push({
      step: stepNum++,
      action: "Apply bucket rule",
      result: `No specific rule for bucket "${input.bucket}", using default chain`,
      matched: false,
    });
  }

  // Step 4: Match destinations by service line priority
  const matchedDestinations: ResolvedDestination[] = [];
  const maxDestinations = policy?.maxDestinations
    ? parseInt(policy.maxDestinations as string, 10)
    : 3;

  // Combine bucket preferences with fallback chain (bucket preferences first)
  const orderedServiceLines = [
    ...preferredServiceLines,
    ...fallbackChain.filter((sl) => !preferredServiceLines.includes(sl)),
  ];

  for (const serviceLine of orderedServiceLines) {
    if (matchedDestinations.length >= maxDestinations) break;

    // Skip emergency service line - we don't route to ED
    if (serviceLine === "emergency") continue;

    const matching = availableDestinations.filter(
      (d) => d.serviceLine === serviceLine
    );

    for (const dest of matching) {
      if (matchedDestinations.length >= maxDestinations) break;
      if (matchedDestinations.some((d) => d.id === dest.id)) continue;

      matchedDestinations.push({
        id: dest.id,
        name: dest.name,
        serviceLine: dest.serviceLine as ServiceLine,
        phone: dest.phone,
        address: formatAddress(dest),
        schedulingUrl: dest.schedulingUrl,
        smsTemplate: dest.smsTemplate,
        requiresProviderSelection: dest.requiresProviderSelection,
        matchReason: bucketRule
          ? `Bucket "${input.bucket}" preference for ${serviceLine}`
          : `Fallback chain: ${serviceLine}`,
      });
    }

    if (matching.length > 0) {
      steps.push({
        step: stepNum++,
        action: `Check ${serviceLine}`,
        result: `Found ${matching.length} ${serviceLine} destination(s)`,
        matched: true,
      });
    }
  }

  // Step 5: If no destinations found, note the gap
  if (matchedDestinations.length === 0) {
    steps.push({
      step: stepNum++,
      action: "Fallback exhausted",
      result: `No destinations available in ZIP ${zip.slice(0, 3)}** for any service line`,
      matched: false,
    });
  }

  // Build explanation
  const explanation: RoutingExplanation = {
    steps,
    zipCoverage: {
      zip: `${zip.slice(0, 3)}**`, // Mask last 2 digits
      availableServiceLines,
      totalDestinations: availableDestinations.length,
    },
  };

  if (bucketRule) {
    explanation.appliedBucketRule = {
      id: bucketRule.id,
      bucket: bucketRule.bucket,
      preferredServiceLines: bucketRule.preferredServiceLines as string[],
    };
  }

  if (policy) {
    explanation.appliedPolicy = {
      id: policy.id,
      name: policy.name,
      fallbackChain: policy.defaultFallbackChain as string[],
    };
  }

  return {
    type: "ROUTING_SUCCESS",
    routingPerformed: true,
    destinations: matchedDestinations,
    explanation,
  };
}

// =============================================================================
// Helpers
// =============================================================================

async function loadRoutingPolicy(
  db: Database,
  tenantId: string
): Promise<RoutingPolicy | null> {
  const result = await db
    .select()
    .from(routingPolicies)
    .where(
      and(
        eq(routingPolicies.tenantId, tenantId),
        eq(routingPolicies.isActive, true)
      )
    )
    .limit(1);

  return result[0] ?? null;
}

async function loadAvailableDestinations(
  db: Database,
  tenantId: string,
  zip: string
): Promise<Destination[]> {
  const result = await db
    .select({
      destination: destinations,
    })
    .from(zipCoverage)
    .innerJoin(destinations, eq(zipCoverage.destinationId, destinations.id))
    .where(
      and(
        eq(zipCoverage.tenantId, tenantId),
        eq(zipCoverage.zip, zip),
        eq(zipCoverage.isActive, true),
        eq(destinations.isActive, true)
      )
    );

  return result.map((r) => r.destination);
}

async function loadBucketRule(
  db: Database,
  tenantId: string,
  bucket: string,
  zip: string
): Promise<BucketRule | null> {
  const result = await db
    .select()
    .from(bucketRules)
    .where(
      and(
        eq(bucketRules.tenantId, tenantId),
        eq(bucketRules.bucket, bucket),
        eq(bucketRules.isActive, true)
      )
    )
    .orderBy(bucketRules.priority)
    .limit(1);

  return result[0] ?? null;
}

function findZipOverride(
  overrides: ZipOverride[] | null,
  zip: string
): ZipOverride | null {
  if (!overrides || overrides.length === 0) return null;

  const exact = overrides.find((o) => o.zip === zip);
  if (exact) return exact;

  for (const override of overrides) {
    if (override.zip.endsWith("*")) {
      const prefix = override.zip.slice(0, -1);
      if (zip.startsWith(prefix)) return override;
    }
  }

  return null;
}

function formatAddress(dest: Destination): string | null {
  const parts = [dest.addressLine1, dest.addressLine2, dest.city, dest.state]
    .filter(Boolean)
    .join(", ");
  return parts || null;
}
