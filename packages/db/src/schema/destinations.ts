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
import { tenants } from "./tenants";

/**
 * Destinations Table
 *
 * Abstract partner endpoints that patients can be routed to.
 * These are NOT specific providers - they represent service categories like
 * "System Urgent Care" or "Access Center Callback".
 *
 * Each destination belongs to a single tenant.
 *
 * v1: Partner destinations only (no external provider directory).
 * Future: Provider directory will link destinations to specific providers
 *         with schedules, addresses, and real-time availability.
 */
export const destinations = pgTable(
  "destinations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    /** Human-readable name (e.g., "ACME Urgent Care - Downtown") */
    name: varchar("name", { length: 255 }).notNull(),
    /** Service line type (urgent_care, primary_care, emergency, etc.) */
    serviceLine: varchar("service_line", { length: 64 }).notNull(),
    /** Additional tags for fine-grained matching (e.g., ["pediatric", "walk-in"]) */
    tags: jsonb("tags").$type<string[]>().default([]),
    /** Street address line 1 */
    addressLine1: varchar("address_line1", { length: 255 }),
    /** Street address line 2 */
    addressLine2: varchar("address_line2", { length: 255 }),
    /** City */
    city: varchar("city", { length: 128 }),
    /** State (2-letter code) */
    state: varchar("state", { length: 2 }),
    /** ZIP code */
    zip: varchar("zip", { length: 10 }),
    /** Phone number for the destination */
    phone: varchar("phone", { length: 32 }),
    /** Optional scheduling URL (for SMS handoff) */
    schedulingUrl: text("scheduling_url"),
    /** Optional custom SMS template (supports variables like {name}, {url}) */
    smsTemplate: text("sms_template"),
    /** Operating hours (JSON structure for flexibility) */
    hours: jsonb("hours").$type<DestinationHours>(),
    /** Whether this destination is active for routing */
    isActive: boolean("is_active").notNull().default(true),
    /** Sort priority (lower = higher priority when multiple match) */
    priority: varchar("priority", { length: 16 }).default("normal"),
    /**
     * Whether this destination requires provider selection.
     * - false: Facility-only (UC, ER, Access Center) - show destination info only
     * - true: Appointment-based (PCP, Specialty) - fetch and show providers
     */
    requiresProviderSelection: boolean("requires_provider_selection").notNull().default(false),
    // =========================================================================
    // Booking Defaults (clinic-level fallbacks for providers)
    // =========================================================================
    /**
     * Default booking phone for this destination/clinic.
     * Providers inherit this if they don't have their own booking_phone.
     */
    defaultBookingPhone: varchar("default_booking_phone", { length: 32 }),
    /**
     * Formatted display version of booking phone (e.g., "(555) 123-4567")
     */
    defaultBookingPhoneDisplay: varchar("default_booking_phone_display", { length: 32 }),
    /**
     * Default online booking URL for this destination/clinic.
     * Used if providers don't have individual booking URLs.
     */
    defaultBookingUrl: text("default_booking_url"),
    /** Audit fields */
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdBy: uuid("created_by"),
  },
  (table) => [
    index("destinations_tenant_id_idx").on(table.tenantId),
    index("destinations_service_line_idx").on(table.serviceLine),
    index("destinations_zip_idx").on(table.zip),
    index("destinations_is_active_idx").on(table.isActive),
    index("destinations_tenant_service_line_idx").on(table.tenantId, table.serviceLine),
  ]
);

export type Destination = typeof destinations.$inferSelect;
export type NewDestination = typeof destinations.$inferInsert;

/**
 * Destination hours structure
 */
export interface DestinationHours {
  /** Standard weekly hours */
  weekly?: {
    monday?: DayHours;
    tuesday?: DayHours;
    wednesday?: DayHours;
    thursday?: DayHours;
    friday?: DayHours;
    saturday?: DayHours;
    sunday?: DayHours;
  };
  /** Whether the destination is 24/7 */
  is24x7?: boolean;
  /** Holiday closures or special hours */
  exceptions?: Array<{
    date: string; // ISO date
    hours?: DayHours;
    closed?: boolean;
  }>;
}

interface DayHours {
  open: string; // HH:MM format
  close: string; // HH:MM format
}

/**
 * Priority levels for destination sorting
 */
export const DESTINATION_PRIORITIES = {
  HIGH: "high",
  NORMAL: "normal",
  LOW: "low",
} as const;

