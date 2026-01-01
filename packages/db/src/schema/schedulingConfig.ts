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
 * Tenant Scheduling Configuration
 *
 * Stores tenant-level configuration for scheduling integrations.
 * Each tenant can have one scheduling configuration that determines
 * how we connect to their scheduling system.
 *
 * SECURITY:
 * - No secrets stored in DB (only KeyVault references)
 * - Read-only integration (no booking, only availability)
 * - Tenant-scoped with RLS
 */
export const tenantSchedulingConfigs = pgTable(
  "tenant_scheduling_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" })
      .unique(), // One config per tenant
    /** Whether scheduling integration is enabled */
    isEnabled: boolean("is_enabled").notNull().default(false),
    /**
     * Scheduling provider type
     * Determines which adapter to use
     */
    provider: varchar("provider", { length: 32 }).notNull().default("none"),
    /**
     * Base URL for the scheduling API (if applicable)
     * For Epic: FHIR endpoint
     * For Cerner: API base URL
     * For custom: webhook/API URL
     */
    baseUrl: varchar("base_url", { length: 512 }),
    /**
     * Authentication method
     * Actual secrets stored in KeyVault/env vars, this is just the method
     */
    authMethod: varchar("auth_method", { length: 32 }),
    /**
     * Reference to the secret in KeyVault (secret name, not the value)
     * e.g., "ACME_EPIC_CLIENT_SECRET"
     */
    authSecretRef: varchar("auth_secret_ref", { length: 128 }),
    /**
     * Client ID for OAuth flows (not secret, can store directly)
     */
    clientId: varchar("client_id", { length: 256 }),
    /**
     * Default timezone for appointments
     * IANA timezone string (e.g., "America/New_York")
     */
    defaultTimezone: varchar("default_timezone", { length: 64 }).default("America/New_York"),
    /**
     * How far in advance to query availability (days)
     */
    lookAheadDays: varchar("look_ahead_days", { length: 4 }).default("14"),
    /**
     * Additional provider-specific configuration
     */
    config: jsonb("config").$type<SchedulingIntegrationConfig>(),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("tenant_scheduling_configs_tenant_id_idx").on(table.tenantId),
    index("tenant_scheduling_configs_provider_idx").on(table.provider),
  ]
);

export type TenantSchedulingConfig = typeof tenantSchedulingConfigs.$inferSelect;
export type NewTenantSchedulingConfig = typeof tenantSchedulingConfigs.$inferInsert;

/**
 * Auth methods for scheduling integrations
 */
export const SCHEDULING_AUTH_METHODS = {
  NONE: "none",
  API_KEY: "api_key",
  OAUTH2_CLIENT_CREDENTIALS: "oauth2_client_credentials",
  OAUTH2_AUTHORIZATION_CODE: "oauth2_authorization_code",
  BASIC: "basic",
  CUSTOM: "custom",
} as const;

export type SchedulingAuthMethod = (typeof SCHEDULING_AUTH_METHODS)[keyof typeof SCHEDULING_AUTH_METHODS];

/**
 * Additional integration configuration (varies by provider)
 */
export interface SchedulingIntegrationConfig {
  /** Epic-specific settings */
  epic?: {
    /** Epic environment (sandbox, production) */
    environment?: "sandbox" | "production";
    /** FHIR version */
    fhirVersion?: "R4" | "STU3";
    /** Organization ID */
    organizationId?: string;
  };
  /** Cerner-specific settings */
  cerner?: {
    /** Cerner tenant ID */
    tenantId?: string;
  };
  /** Athena-specific settings */
  athena?: {
    /** Practice ID */
    practiceId?: string;
  };
  /** Custom/webhook settings */
  custom?: {
    /** Custom headers to include */
    headers?: Record<string, string>;
    /** Request timeout in ms */
    timeoutMs?: number;
  };
  /** Rate limiting */
  rateLimit?: {
    /** Max requests per minute */
    maxPerMinute?: number;
    /** Max concurrent requests */
    maxConcurrent?: number;
  };
}

/**
 * Scheduling providers supported
 */
export const SCHEDULING_INTEGRATION_PROVIDERS = {
  NONE: "none",
  EPIC: "epic",
  CERNER: "cerner",
  ATHENA: "athena",
  ZOCDOC: "zocdoc",
  CUSTOM: "custom",
  MOCK: "mock", // For development/testing
} as const;

export type SchedulingIntegrationProvider =
  (typeof SCHEDULING_INTEGRATION_PROVIDERS)[keyof typeof SCHEDULING_INTEGRATION_PROVIDERS];

