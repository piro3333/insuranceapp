import {
  pgTable,
  uuid,
  varchar,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { tenants } from "./tenants";
import { destinations } from "./destinations";

/**
 * ZIP Coverage Table
 *
 * Maps ZIP codes to available destinations for a tenant.
 * This determines which destinations are "in coverage" for a given ZIP.
 *
 * Design:
 * - One row per ZIP + destination combination
 * - A destination can cover multiple ZIPs
 * - A ZIP can have multiple available destinations
 */
export const zipCoverage = pgTable(
  "zip_coverage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** 5-digit ZIP code */
    zip: varchar("zip", { length: 5 }).notNull(),
    /** The destination available for this ZIP */
    destinationId: uuid("destination_id")
      .notNull()
      .references(() => destinations.id, { onDelete: "cascade" }),
    /** Whether this coverage entry is active */
    isActive: boolean("is_active").notNull().default(true),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("zip_coverage_tenant_id_idx").on(table.tenantId),
    index("zip_coverage_zip_idx").on(table.zip),
    index("zip_coverage_destination_id_idx").on(table.destinationId),
    index("zip_coverage_tenant_zip_idx").on(table.tenantId, table.zip),
    // Unique: one entry per tenant + zip + destination
    index("zip_coverage_unique_idx").on(table.tenantId, table.zip, table.destinationId),
  ]
);

export type ZipCoverage = typeof zipCoverage.$inferSelect;
export type NewZipCoverage = typeof zipCoverage.$inferInsert;

/**
 * Helper type for ZIP coverage with destination details
 */
export interface ZipCoverageWithDestination extends ZipCoverage {
  destination: {
    id: string;
    name: string;
    serviceLine: string;
    phone?: string | null;
    schedulingUrl?: string | null;
  };
}

