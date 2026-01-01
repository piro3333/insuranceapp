import { NextRequest, NextResponse } from "next/server";
import { getDb, providers, destinations } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditCreate } from "@/lib/audit";

/**
 * GET /api/providers
 * List providers, optionally filtered by tenant or destination
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const destinationId = request.nextUrl.searchParams.get("destination_id");
    const db = getDb();

    let result;

    if (destinationId) {
      result = await db
        .select()
        .from(providers)
        .where(eq(providers.destinationId, destinationId));
    } else if (tenantId) {
      result = await db
        .select()
        .from(providers)
        .where(eq(providers.tenantId, tenantId));
    } else {
      result = await db.select().from(providers).limit(500);
    }

    return NextResponse.json({ providers: result });
  } catch (err: any) {
    console.error("[api/providers] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch providers" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/providers
 * Create a new provider
 */
export async function POST(request: NextRequest) {
  try {
    // Placeholder auth
    let user: AdminUser = {
      id: "system",
      email: "admin@openscope.health",
      name: "System Admin",
      role: "super_admin",
    };

    const authHeader = request.headers.get("authorization");
    if (process.env.NODE_ENV === "production" && authHeader) {
      const authUser = validateAuthHeader(authHeader);
      if (!authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = authUser;
    }

    const body = await request.json();

    // Validate required fields
    if (!body.tenant_id || !body.destination_id || !body.display_name) {
      return NextResponse.json(
        { error: "Missing required fields: tenant_id, destination_id, display_name" },
        { status: 400 }
      );
    }

    const db = getDb();

    // Verify destination exists and belongs to tenant
    const [dest] = await db
      .select()
      .from(destinations)
      .where(eq(destinations.id, body.destination_id))
      .limit(1);

    if (!dest) {
      return NextResponse.json(
        { error: "Destination not found" },
        { status: 404 }
      );
    }

    if (dest.tenantId !== body.tenant_id) {
      return NextResponse.json(
        { error: "Destination does not belong to this tenant" },
        { status: 403 }
      );
    }

    // Warn if destination doesn't require provider selection (but allow it)
    if (!dest.requiresProviderSelection) {
      console.warn(
        `[api/providers] Creating provider for destination ${dest.id} which has requires_provider_selection=false`
      );
    }

    const [newProvider] = await db
      .insert(providers)
      .values({
        tenantId: body.tenant_id,
        destinationId: body.destination_id,
        displayName: body.display_name,
        credentials: body.credentials ?? null,
        specialty: body.specialty ?? null,
        isActive: body.is_active ?? true,
        acceptsNewPatients: body.accepts_new_patients ?? true,
        schedulingUrl: body.scheduling_url ?? null,
        photoUrl: body.photo_url ?? null,
        bio: body.bio ?? null,
        // Scheduling integration fields
        schedulingProvider: body.scheduling_provider ?? null,
        schedulingResourceId: body.scheduling_resource_id ?? null,
        schedulingLocationId: body.scheduling_location_id ?? null,
        schedulingProfile: body.scheduling_profile ?? null,
        // Booking handoff fields
        bookingMode: body.booking_mode ?? "phone",
        bookingUrl: body.booking_url ?? null,
        bookingPhone: body.booking_phone ?? null,
        bookingPhoneDisplay: body.booking_phone_display ?? null,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Audit log - only log IDs, not provider data
    await auditCreate(
      "provider",
      newProvider.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      { id: newProvider.id, destination_id: body.destination_id },
      body.tenant_id
    );

    return NextResponse.json({ provider: newProvider }, { status: 201 });
  } catch (err: any) {
    console.error("[api/providers] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create provider" },
      { status: 500 }
    );
  }
}

