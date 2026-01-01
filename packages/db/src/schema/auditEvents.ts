import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Audit Events Table
 *
 * Immutable log of all configuration changes for compliance and debugging.
 *
 * Design principles:
 * - APPEND-ONLY: No updates or deletes on this table
 * - NO PHI: Never log user content, transcripts, or sensitive health info
 * - Structured: Use JSON for before/after state to support any entity type
 *
 * Logged events include:
 * - Tenant CRUD operations
 * - Module enable/disable
 * - Destination changes
 * - ZIP coverage changes
 * - Bucket rule changes
 * - Routing policy changes
 */
export const auditEvents = pgTable(
  "audit_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Tenant scope (null for system-level events) */
    tenantId: uuid("tenant_id").references(() => tenants.id, { onDelete: "set null" }),
    /** Event type (e.g., "tenant.created", "destination.updated") */
    eventType: varchar("event_type", { length: 128 }).notNull(),
    /** The entity type being changed */
    entityType: varchar("entity_type", { length: 64 }).notNull(),
    /** The entity ID being changed */
    entityId: uuid("entity_id"),
    /** What changed - action type */
    action: varchar("action", { length: 32 }).notNull(),
    /** Who performed the action (admin user ID) */
    actorId: uuid("actor_id"),
    /** Actor email/identifier for display (denormalized for query performance) */
    actorEmail: varchar("actor_email", { length: 255 }),
    /** Actor type (e.g., "admin", "system", "api") */
    actorType: varchar("actor_type", { length: 32 }).notNull().default("admin"),
    /** State before the change (null for creates) */
    beforeState: jsonb("before_state"),
    /** State after the change (null for deletes) */
    afterState: jsonb("after_state"),
    /** Additional context/metadata */
    metadata: jsonb("metadata").$type<AuditMetadata>(),
    /** IP address of the request (for security auditing) */
    ipAddress: varchar("ip_address", { length: 45 }),
    /** User agent of the request */
    userAgent: text("user_agent"),
    /** When the event occurred */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_events_tenant_id_idx").on(table.tenantId),
    index("audit_events_event_type_idx").on(table.eventType),
    index("audit_events_entity_type_idx").on(table.entityType),
    index("audit_events_entity_id_idx").on(table.entityId),
    index("audit_events_actor_id_idx").on(table.actorId),
    index("audit_events_created_at_idx").on(table.createdAt),
    // Composite for common queries
    index("audit_events_tenant_created_idx").on(table.tenantId, table.createdAt),
    index("audit_events_entity_created_idx").on(table.entityType, table.entityId, table.createdAt),
  ]
);

export type AuditEvent = typeof auditEvents.$inferSelect;
export type NewAuditEvent = typeof auditEvents.$inferInsert;

/**
 * Audit metadata structure
 */
export interface AuditMetadata {
  /** Request ID for correlation */
  requestId?: string;
  /** Reason for the change (if provided) */
  reason?: string;
  /** Additional context */
  context?: Record<string, unknown>;
}

/**
 * Standard audit event types
 */
export const AUDIT_EVENT_TYPES = {
  // Tenant events
  TENANT_CREATED: "tenant.created",
  TENANT_UPDATED: "tenant.updated",
  TENANT_DEACTIVATED: "tenant.deactivated",
  // Module events
  MODULE_ENABLED: "module.enabled",
  MODULE_DISABLED: "module.disabled",
  MODULE_CONFIG_UPDATED: "module.config_updated",
  // Destination events
  DESTINATION_CREATED: "destination.created",
  DESTINATION_UPDATED: "destination.updated",
  DESTINATION_DELETED: "destination.deleted",
  // ZIP coverage events
  ZIP_COVERAGE_CREATED: "zip_coverage.created",
  ZIP_COVERAGE_UPDATED: "zip_coverage.updated",
  ZIP_COVERAGE_DELETED: "zip_coverage.deleted",
  ZIP_COVERAGE_BULK_IMPORT: "zip_coverage.bulk_import",
  // Bucket rule events
  BUCKET_RULE_CREATED: "bucket_rule.created",
  BUCKET_RULE_UPDATED: "bucket_rule.updated",
  BUCKET_RULE_DELETED: "bucket_rule.deleted",
  // Policy events
  ROUTING_POLICY_CREATED: "routing_policy.created",
  ROUTING_POLICY_UPDATED: "routing_policy.updated",
  ROUTING_POLICY_ACTIVATED: "routing_policy.activated",
  // Provider events
  PROVIDER_CREATED: "provider.created",
  PROVIDER_UPDATED: "provider.updated",
  PROVIDER_DELETED: "provider.deleted",
} as const;

export type AuditEventType = (typeof AUDIT_EVENT_TYPES)[keyof typeof AUDIT_EVENT_TYPES];

/**
 * Standard audit actions
 */
export const AUDIT_ACTIONS = {
  CREATE: "create",
  UPDATE: "update",
  DELETE: "delete",
  ACTIVATE: "activate",
  DEACTIVATE: "deactivate",
  ENABLE: "enable",
  DISABLE: "disable",
  BULK_IMPORT: "bulk_import",
} as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[keyof typeof AUDIT_ACTIONS];

/**
 * Entity types for audit logging
 */
export const AUDIT_ENTITY_TYPES = {
  TENANT: "tenant",
  TENANT_MODULE: "tenant_module",
  DESTINATION: "destination",
  ZIP_COVERAGE: "zip_coverage",
  BUCKET_RULE: "bucket_rule",
  ROUTING_POLICY: "routing_policy",
  PROVIDER: "provider",
} as const;

export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[keyof typeof AUDIT_ENTITY_TYPES];

