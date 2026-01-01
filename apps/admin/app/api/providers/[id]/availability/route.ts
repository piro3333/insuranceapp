import { NextRequest, NextResponse } from "next/server";
import { getDb, providers } from "@/lib/db";
import { eq } from "drizzle-orm";
import { getSchedulingService } from "@/lib/scheduling";
import { resolveBookingOptions, formatBookingForApi } from "@/lib/booking";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/providers/[id]/availability
 *
 * Get available appointment slots for a provider.
 *
 * Query params:
 * - start: Start date (ISO 8601, default: today)
 * - end: End date (ISO 8601, default: 7 days from start)
 * - timezone: IANA timezone (default: America/New_York)
 * - limit: Max slots to return (default: 20)
 *
 * Response:
 * {
 *   provider_id: string,
 *   provider_name: string,
 *   slots: [{
 *     slot_id?: string,
 *     start_time: string,
 *     end_time: string,
 *     duration_minutes: number,
 *     timezone: string,
 *     booking_url?: string,
 *     location_name?: string,
 *     visit_type?: string,
 *     is_telehealth?: boolean
 *   }],
 *   source: "live" | "cached" | "mock",
 *   fetched_at: string
 * }
 *
 * Compliance:
 * - Read-only (no booking)
 * - Logs only counts, not slot data
 * - Tenant-scoped
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: providerId } = await params;
    const url = request.nextUrl;

    // Parse query params
    const startDate = url.searchParams.get("start") ?? new Date().toISOString().split("T")[0];
    const endDateParam = url.searchParams.get("end");
    const endDate = endDateParam ?? addDays(startDate, 7);
    const timezone = url.searchParams.get("timezone") ?? "America/New_York";
    const limit = parseInt(url.searchParams.get("limit") ?? "20", 10);

    // Get provider to determine tenant
    const db = getDb();
    const [provider] = await db
      .select()
      .from(providers)
      .where(eq(providers.id, providerId))
      .limit(1);

    if (!provider) {
      return NextResponse.json(
        { error: "Provider not found" },
        { status: 404 }
      );
    }

    // Resolve booking options for this provider
    const bookingOptions = await resolveBookingOptions({
      tenantId: provider.tenantId,
      providerId,
    });

    // Check if provider has scheduling configured
    if (!provider.schedulingResourceId) {
      return NextResponse.json({
        provider_id: providerId,
        provider_name: provider.displayName,
        slots: [],
        message: "Scheduling integration not configured for this provider",
        source: "none",
        fetched_at: new Date().toISOString(),
        // Include booking info even without slots
        ...formatBookingForApi(bookingOptions),
      });
    }

    // Get availability via scheduling service
    const schedulingService = getSchedulingService();
    const result = await schedulingService.getAvailability({
      tenantId: provider.tenantId,
      providerId,
      startDate,
      endDate,
      timezone,
      limit,
    });

    // Log only counts (compliance)
    console.log(
      `[api/providers/[id]/availability] provider_id=${providerId} slots_count=${result.slots.length} source=${result.source}`
    );

    // If slots have booking URLs from adapter, update booking options
    const adapterBookingUrl = result.slots[0]?.bookingUrl;
    const finalBookingOptions = adapterBookingUrl && bookingOptions.mode === "online"
      ? { ...bookingOptions, url: adapterBookingUrl, source: "adapter" as const }
      : bookingOptions;

    // Transform to snake_case for API
    return NextResponse.json({
      provider_id: result.providerId,
      provider_name: result.providerName,
      slots: result.slots.map((slot) => ({
        slot_id: slot.slotId,
        start_time: slot.startTime,
        end_time: slot.endTime,
        duration_minutes: slot.durationMinutes,
        timezone: slot.timezone,
        booking_url: slot.bookingUrl,
        location_name: slot.locationName,
        visit_type: slot.visitType,
        is_telehealth: slot.isTelehealth,
      })),
      has_more: result.hasMore,
      source: result.source,
      fetched_at: result.fetchedAt,
      // Include resolved booking options
      ...formatBookingForApi(finalBookingOptions),
    });
  } catch (err: any) {
    console.error("[api/providers/[id]/availability] error:", err.message);

    // Handle specific scheduling errors
    if (err.code === "INTEGRATION_DISABLED") {
      return NextResponse.json({
        provider_id: (await params).id,
        slots: [],
        message: "Scheduling integration is disabled for this tenant",
        source: "none",
        fetched_at: new Date().toISOString(),
      });
    }

    return NextResponse.json(
      { error: err.message ?? "Failed to fetch availability" },
      { status: 500 }
    );
  }
}

/**
 * Add days to a date string
 */
function addDays(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

