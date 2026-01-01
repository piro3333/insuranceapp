/**
 * Booking Resolution Service
 *
 * Resolves booking options for a provider based on:
 * 1. Provider's explicit booking settings
 * 2. Destination defaults (fallback)
 * 3. Scheduling adapter output (runtime)
 *
 * This is NOT part of routing - it's presentation logic.
 *
 * SECURITY:
 * - Tenant-scoped lookups
 * - No PHI logging
 */

import { getDb, providers, destinations } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import type { BookingMode, ResolvedBookingOptions } from "@openscope/db/schema";

// =============================================================================
// Types
// =============================================================================

export interface ResolveBookingInput {
  tenantId: string;
  providerId: string;
  /** Optional: booking URL from scheduling adapter (takes precedence) */
  adapterBookingUrl?: string;
}

export interface ResolveBookingResult {
  mode: BookingMode;
  url?: string;
  phone?: string;
  phoneDisplay?: string;
  source: "provider" | "destination" | "adapter" | "none";
  message?: string;
}

// =============================================================================
// Resolution Logic
// =============================================================================

/**
 * Resolve booking options for a provider
 *
 * Resolution order:
 * 1. If booking_mode == "online":
 *    - Use adapterBookingUrl if provided
 *    - Else use provider.booking_url
 *    - Else use destination.default_booking_url
 * 2. If booking_mode == "phone":
 *    - Use provider.booking_phone
 *    - Else use destination.default_booking_phone
 * 3. If booking_mode == "none" or nothing found:
 *    - Return safe message
 */
export async function resolveBookingOptions(
  input: ResolveBookingInput
): Promise<ResolveBookingResult> {
  const { tenantId, providerId, adapterBookingUrl } = input;

  const db = getDb();

  // Fetch provider with destination (tenant-scoped)
  const [provider] = await db
    .select()
    .from(providers)
    .where(
      and(
        eq(providers.id, providerId),
        eq(providers.tenantId, tenantId)
      )
    )
    .limit(1);

  if (!provider) {
    return {
      mode: "none",
      source: "none",
      message: "Provider not found",
    };
  }

  // Fetch destination for fallback values
  const [destination] = await db
    .select()
    .from(destinations)
    .where(eq(destinations.id, provider.destinationId))
    .limit(1);

  const bookingMode = (provider.bookingMode as BookingMode) ?? "phone";

  // Handle "online" mode
  if (bookingMode === "online") {
    // Priority: adapter > provider > destination
    if (adapterBookingUrl) {
      return {
        mode: "online",
        url: adapterBookingUrl,
        source: "adapter",
      };
    }

    if (provider.bookingUrl) {
      return {
        mode: "online",
        url: provider.bookingUrl,
        source: "provider",
      };
    }

    if (destination?.defaultBookingUrl) {
      return {
        mode: "online",
        url: destination.defaultBookingUrl,
        source: "destination",
      };
    }

    // Fallback to phone if online URL not found
    return resolvePhoneBooking(provider, destination);
  }

  // Handle "phone" mode
  if (bookingMode === "phone") {
    return resolvePhoneBooking(provider, destination);
  }

  // Handle "none" mode
  return {
    mode: "none",
    source: "none",
    message: "Online scheduling not available. Please contact the clinic directly.",
  };
}

/**
 * Resolve phone booking with fallback
 */
function resolvePhoneBooking(
  provider: {
    bookingPhone?: string | null;
    bookingPhoneDisplay?: string | null;
  },
  destination?: {
    defaultBookingPhone?: string | null;
    defaultBookingPhoneDisplay?: string | null;
    phone?: string | null;
  } | null
): ResolveBookingResult {
  // Try provider phone first
  if (provider.bookingPhone) {
    return {
      mode: "phone",
      phone: provider.bookingPhone,
      phoneDisplay: provider.bookingPhoneDisplay ?? provider.bookingPhone,
      source: "provider",
    };
  }

  // Fall back to destination booking phone
  if (destination?.defaultBookingPhone) {
    return {
      mode: "phone",
      phone: destination.defaultBookingPhone,
      phoneDisplay: destination.defaultBookingPhoneDisplay ?? destination.defaultBookingPhone,
      source: "destination",
    };
  }

  // Fall back to destination general phone
  if (destination?.phone) {
    return {
      mode: "phone",
      phone: destination.phone,
      phoneDisplay: destination.phone,
      source: "destination",
    };
  }

  // No phone available
  return {
    mode: "none",
    source: "none",
    message: "Contact information not available",
  };
}

// =============================================================================
// Batch Resolution
// =============================================================================

export interface BatchBookingInput {
  tenantId: string;
  providerIds: string[];
  /** Map of provider ID to adapter booking URL */
  adapterBookingUrls?: Record<string, string>;
}

export interface BatchBookingResult {
  results: Array<{
    providerId: string;
    booking: ResolveBookingResult;
  }>;
}

/**
 * Resolve booking options for multiple providers
 */
export async function resolveBookingOptionsBatch(
  input: BatchBookingInput
): Promise<BatchBookingResult> {
  const results = await Promise.all(
    input.providerIds.map(async (providerId) => {
      const booking = await resolveBookingOptions({
        tenantId: input.tenantId,
        providerId,
        adapterBookingUrl: input.adapterBookingUrls?.[providerId],
      });
      return { providerId, booking };
    })
  );

  return { results };
}

// =============================================================================
// Helpers for API responses
// =============================================================================

/**
 * Format booking options for API response
 */
export function formatBookingForApi(booking: ResolveBookingResult) {
  return {
    booking_mode: booking.mode,
    booking_url: booking.url,
    booking_phone: booking.phone,
    booking_phone_display: booking.phoneDisplay,
    booking_source: booking.source,
    booking_message: booking.message,
  };
}

