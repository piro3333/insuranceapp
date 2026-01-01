import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

/**
 * Tenants Table
 *
 * Represents health systems (hospitals/health networks) using the platform.
 * Identified by subdomain (slug) for multi-tenant routing.
 */
export const tenants = pgTable(
  "tenants",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** URL slug for subdomain routing (e.g., "acme" -> acme.openscope.com) */
    slug: varchar("slug", { length: 63 }).notNull().unique(),
    /** Display name for the tenant */
    name: varchar("name", { length: 255 }).notNull(),
    /** Optional custom domain (for future use) */
    customDomain: varchar("custom_domain", { length: 255 }),
    /** Whether the tenant is active */
    isActive: boolean("is_active").notNull().default(true),
    /** Tenant-level settings (JSON blob for extensibility) */
    settings: jsonb("settings").$type<TenantSettings>().default({}),
    /** Contact email for the tenant admin */
    contactEmail: varchar("contact_email", { length: 255 }),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("tenants_slug_idx").on(table.slug),
    index("tenants_custom_domain_idx").on(table.customDomain),
    index("tenants_is_active_idx").on(table.isActive),
  ]
);

export type Tenant = typeof tenants.$inferSelect;
export type NewTenant = typeof tenants.$inferInsert;

/**
 * Tenant settings schema (JSON blob)
 */
export interface TenantSettings {
  /** Timezone for the tenant */
  timezone?: string;
  /** Default phone number for access center */
  accessCenterPhone?: string;
  /** SMS sender name/number */
  smsSender?: string;
  /** Feature toggles specific to this tenant */
  featureFlags?: Record<string, boolean>;
}

/**
 * Tenant Modules Table
 *
 * Tracks which modules are enabled for each tenant.
 * Modules are toggled by OpenScope admins, not hospital admins.
 */
export const tenantModules = pgTable(
  "tenant_modules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** Module identifier (e.g., "routing", "voice", "insurance_rag") */
    moduleKey: varchar("module_key", { length: 64 }).notNull(),
    /** Whether this module is enabled for the tenant */
    isEnabled: boolean("is_enabled").notNull().default(false),
    /** Module-specific configuration */
    config: jsonb("config").$type<Record<string, unknown>>().default({}),
    /** When the module was enabled/disabled */
    enabledAt: timestamp("enabled_at", { withTimezone: true }),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("tenant_modules_tenant_id_idx").on(table.tenantId),
    index("tenant_modules_module_key_idx").on(table.moduleKey),
    // Unique constraint: one entry per tenant+module
    index("tenant_modules_tenant_module_unique_idx").on(table.tenantId, table.moduleKey),
  ]
);

export type TenantModule = typeof tenantModules.$inferSelect;
export type NewTenantModule = typeof tenantModules.$inferInsert;

/**
 * Standard module keys
 */
export const MODULE_KEYS = {
  ROUTING: "routing",
  VOICE: "voice",
  INSURANCE_RAG: "insurance_rag",
  SMS_HANDOFF: "sms_handoff",
  PROVIDER_DIRECTORY: "provider_directory",
} as const;

export type ModuleKey = (typeof MODULE_KEYS)[keyof typeof MODULE_KEYS];

