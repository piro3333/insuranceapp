import {
  pgTable,
  uuid,
  varchar,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";

/**
 * Bucket Rules Table
 *
 * Defines routing preferences for each symptom bucket within a tenant.
 * Specifies which service lines are preferred and in what order.
 *
 * Design for extensibility:
 * - `bucket` is the symptom bucket (from taxonomy)
 * - `zipOverrides` allows per-ZIP customization within a rule
 * - Future: can add sub-bucket or condition-specific overrides via tags/conditions fields
 */
export const bucketRules = pgTable(
  "bucket_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** Symptom bucket key (from taxonomy) */
    bucket: varchar("bucket", { length: 64 }).notNull(),
    /** Preferred service lines in order (e.g., ["urgent_care", "primary_care"]) */
    preferredServiceLines: jsonb("preferred_service_lines").$type<string[]>().notNull(),
    /** Priority within the same bucket (for multiple rules) - lower = higher priority */
    priority: integer("priority").notNull().default(100),
    /** ZIP-specific overrides within this rule */
    zipOverrides: jsonb("zip_overrides").$type<ZipOverride[]>().default([]),
    /**
     * Tags for future sub-bucket matching (e.g., ["pediatric", "severe"])
     * v1: Not used for matching, but schema supports it for extensibility
     */
    matchTags: jsonb("match_tags").$type<string[]>().default([]),
    /**
     * Conditions for future condition-specific overrides
     * v1: Not used, but schema supports it
     */
    matchConditions: jsonb("match_conditions").$type<string[]>().default([]),
    /** Whether this rule is active */
    isActive: boolean("is_active").notNull().default(true),
    /** Optional description for admin reference */
    description: varchar("description", { length: 512 }),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("bucket_rules_tenant_id_idx").on(table.tenantId),
    index("bucket_rules_bucket_idx").on(table.bucket),
    index("bucket_rules_tenant_bucket_idx").on(table.tenantId, table.bucket),
    index("bucket_rules_priority_idx").on(table.priority),
  ]
);

export type BucketRule = typeof bucketRules.$inferSelect;
export type NewBucketRule = typeof bucketRules.$inferInsert;

/**
 * ZIP override structure within a bucket rule
 */
export interface ZipOverride {
  /** ZIP code or ZIP prefix (e.g., "10001" or "100*") */
  zip: string;
  /** Override service lines for this ZIP */
  preferredServiceLines?: string[];
  /** Override priority for this ZIP */
  priority?: number;
  /** Specific destination IDs to prefer for this ZIP */
  preferredDestinationIds?: string[];
}

