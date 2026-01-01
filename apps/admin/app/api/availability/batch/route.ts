import { NextRequest, NextResponse } from "next/server";
import { getDb, providers } from "@/lib/db";
import { inArray } from "drizzle-orm";
import { getSchedulingService } from "@/lib/scheduling";

/**
 * POST /api/availability/batch
 *
 * Get availability for multiple providers in a single request.
 * Reduces round trips when showing top 3 matched providers.
 *
 * Request body:
 * {
 *   provider_ids: string[],
 *   start?: string,      // ISO date, default: today
 *   end?: string,        // ISO date, default: 7 days from start
 *   timezone?: string,   // default: America/New_York
 *   limit_per_provider?: number  // default: 5
 * }
 *
 * Response:
 * {
 *   results: [{ provider_id, provider_name, slots, source }],
 *   errors: [{ provider_id, error }],
 *   fetched_at: string
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const providerIds: string[] = body.provider_ids ?? [];
    if (providerIds.length === 0) {
      return NextResponse.json(
        { error: "provider_ids is required" },
        { status: 400 }
      );
    }

    if (providerIds.length > 10) {
      return NextResponse.json(
        { error: "Maximum 10 providers per batch request" },
        { status: 400 }
      );
    }

    const startDate = body.start ?? new Date().toISOString().split("T")[0];
    const endDate = body.end ?? addDays(startDate, 7);
    const timezone = body.timezone ?? "America/New_York";
    const limitPerProvider = body.limit_per_provider ?? 5;

    // Get providers to determine tenant (must all be same tenant)
    const db = getDb();
    const providerRecords = await db
      .select()
      .from(providers)
      .where(inArray(providers.id, providerIds));

    if (providerRecords.length === 0) {
      return NextResponse.json(
        { error: "No providers found" },
        { status: 404 }
      );
    }

    // Verify all providers belong to the same tenant
    const tenantIds = new Set(providerRecords.map((p) => p.tenantId));
    if (tenantIds.size > 1) {
      return NextResponse.json(
        { error: "All providers must belong to the same tenant" },
        { status: 400 }
      );
    }

    const tenantId = providerRecords[0].tenantId;

    // Get batch availability
    const schedulingService = getSchedulingService();
    const result = await schedulingService.getBatchAvailability({
      tenantId,
      providerIds,
      startDate,
      endDate,
      timezone,
      limitPerProvider,
    });

    // Log only counts (compliance)
    console.log(
      `[api/availability/batch] tenant_id=${tenantId} providers_requested=${providerIds.length} ` +
        `providers_returned=${result.results.length} errors=${result.errors.length}`
    );

    return NextResponse.json({
      results: result.results.map((r) => ({
        provider_id: r.providerId,
        provider_name: r.providerName,
        slots: r.slots.map((slot) => ({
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
        source: r.source,
      })),
      errors: result.errors,
      fetched_at: result.fetchedAt,
    });
  } catch (err: any) {
    console.error("[api/availability/batch] error:", err.message);
    return NextResponse.json(
      { error: err.message ?? "Failed to fetch availability" },
      { status: 500 }
    );
  }
}

function addDays(dateStr: string, days: number): string {
  const date = new Date(dateStr);
  date.setDate(date.getDate() + days);
  return date.toISOString().split("T")[0];
}

