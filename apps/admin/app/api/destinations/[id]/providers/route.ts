import { NextRequest, NextResponse } from "next/server";
import { getDb, providers, destinations } from "@/lib/db";
import { eq, and } from "drizzle-orm";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/destinations/[id]/providers
 * 
 * Get providers for a destination.
 * 
 * Query params:
 * - active_only: boolean (default true) - only return active providers
 * - accepting_only: boolean (default true) - only return providers accepting new patients
 * - limit: number (default 3) - max providers to return
 * 
 * Response includes destination info for context.
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id: destinationId } = await params;
    const url = request.nextUrl;
    
    const activeOnly = url.searchParams.get("active_only") !== "false";
    const acceptingOnly = url.searchParams.get("accepting_only") !== "false";
    const limit = parseInt(url.searchParams.get("limit") ?? "3", 10);

    const db = getDb();

    // Get destination first
    const [destination] = await db
      .select()
      .from(destinations)
      .where(eq(destinations.id, destinationId))
      .limit(1);

    if (!destination) {
      return NextResponse.json(
        { error: "Destination not found" },
        { status: 404 }
      );
    }

    // If destination doesn't require provider selection, return empty
    if (!destination.requiresProviderSelection) {
      return NextResponse.json({
        destination: {
          id: destination.id,
          name: destination.name,
          service_line: destination.serviceLine,
          requires_provider_selection: false,
        },
        providers: [],
        message: "This destination does not require provider selection",
      });
    }

    // Build conditions
    const conditions = [eq(providers.destinationId, destinationId)];
    
    if (activeOnly) {
      conditions.push(eq(providers.isActive, true));
    }
    
    if (acceptingOnly) {
      conditions.push(eq(providers.acceptsNewPatients, true));
    }

    const result = await db
      .select()
      .from(providers)
      .where(and(...conditions))
      .limit(limit);

    return NextResponse.json({
      destination: {
        id: destination.id,
        name: destination.name,
        service_line: destination.serviceLine,
        requires_provider_selection: true,
        phone: destination.phone,
        scheduling_url: destination.schedulingUrl,
      },
      providers: result.map((p) => ({
        id: p.id,
        display_name: p.displayName,
        credentials: p.credentials,
        specialty: p.specialty,
        is_active: p.isActive,
        accepts_new_patients: p.acceptsNewPatients,
        scheduling_url: p.schedulingUrl ?? destination.schedulingUrl,
        photo_url: p.photoUrl,
      })),
    });
  } catch (err: any) {
    console.error("[api/destinations/[id]/providers] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch providers" },
      { status: 500 }
    );
  }
}

