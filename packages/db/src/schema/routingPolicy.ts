import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Routing Policies Table
 *
 * Defines tenant-level routing policies including:
 * - Default fallback chains for non-emergent routing
 * - Safety interrupt configuration (message when emergency detected)
 * - Global routing settings
 *
 * NOTE: OpenScope is for NON-EMERGENT navigation only.
 * There is no "emergency routing" - only a safety interrupt message.
 *
 * Each tenant should have exactly one active policy.
 */
export const routingPolicies = pgTable(
  "routing_policies",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** Policy name for reference */
    name: varchar("name", { length: 128 }).notNull().default("Default Policy"),
    /**
     * Default fallback chain for non-emergent routing.
     * Array of service line keys in order of preference.
     * NOTE: Should NOT include "emergency" - ED is never routed to.
     */
    defaultFallbackChain: jsonb("default_fallback_chain").$type<string[]>().notNull(),
    /**
     * Safety interrupt configuration.
     * Displayed when user_marked_emergency or red_flag is true.
     * Routing STOPS - this is not triage, just a safety off-ramp.
     */
    safetyInterruptConfig: jsonb("safety_interrupt_config").$type<SafetyInterruptConfig>(),
    /**
     * Maximum number of destinations to return
     */
    maxDestinations: varchar("max_destinations", { length: 8 }).default("3"),
    /**
     * Whether this policy is active (only one should be active per tenant)
     */
    isActive: boolean("is_active").notNull().default(true),
    /**
     * @deprecated Emergency fallback chain - not used.
     * OpenScope is non-emergent only. Kept for backwards compatibility.
     * Will be removed in migration after all clients update.
     */
    emergencyFallbackChain: jsonb("emergency_fallback_chain").$type<string[]>(),
    /**
     * @deprecated Emergency policy - replaced by safetyInterruptConfig.
     * Kept for backwards compatibility.
     */
    emergencyPolicy: jsonb("emergency_policy").$type<LegacyEmergencyPolicy>(),
    /**
     * @deprecated Not used - ED is never routed to.
     */
    allowExternalEmergency: boolean("allow_external_emergency").default(false),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("routing_policies_tenant_id_idx").on(table.tenantId),
    index("routing_policies_is_active_idx").on(table.isActive),
    index("routing_policies_tenant_active_idx").on(table.tenantId, table.isActive),
  ]
);

export type RoutingPolicy = typeof routingPolicies.$inferSelect;
export type NewRoutingPolicy = typeof routingPolicies.$inferInsert;

/**
 * Safety interrupt configuration
 *
 * Displayed when emergency indicators are detected.
 * This is NOT triage - it's a good-samaritan safety off-ramp.
 */
export interface SafetyInterruptConfig {
  /** Custom message to display (overrides default) */
  message?: string;
  /** Custom instructions (overrides default) */
  instructions?: string[];
  /** Whether to show the safety interrupt (default: true) */
  enabled?: boolean;
}

/**
 * Default safety interrupt configuration
 */
export const DEFAULT_SAFETY_INTERRUPT_CONFIG: SafetyInterruptConfig = {
  message:
    "OpenScope is designed for non-emergency health navigation. " +
    "Based on your response, we recommend seeking immediate medical attention.",
  instructions: [
    "If you are experiencing a medical emergency, call 911 immediately.",
    "Go to your nearest emergency room for immediate evaluation.",
    "If you're unsure, err on the side of caution and seek emergency care.",
  ],
  enabled: true,
};

/**
 * @deprecated Legacy emergency policy - replaced by SafetyInterruptConfig
 * Kept for backwards compatibility only.
 */
export interface LegacyEmergencyPolicy {
  triggers?: {
    userMarkedEmergency?: boolean;
    redFlag?: boolean;
    buckets?: string[];
    keywords?: string[];
  };
  action?: {
    routeToPartnerED?: boolean;
    suggest911?: boolean;
    message?: string;
  };
}

/**
 * Default fallback chain values (non-emergent only)
 */
export const DEFAULT_FALLBACK_CHAIN = ["urgent_care", "primary_care", "access_center"];

/**
 * @deprecated Emergency chain not used - OpenScope is non-emergent only.
 */
export const DEFAULT_EMERGENCY_CHAIN: string[] = [];
