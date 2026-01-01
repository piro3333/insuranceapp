import { NextRequest, NextResponse } from "next/server";
import { getDb, providers, destinations } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditUpdate, auditDelete } from "@/lib/audit";
import { resolveBookingOptions, formatBookingForApi } from "@/lib/booking";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/providers/[id]
 * Get a single provider
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const [provider] = await db
      .select()
      .from(providers)
      .where(eq(providers.id, id))
      .limit(1);

    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Optionally resolve booking (if query param present)
    const includeBooking = request.nextUrl.searchParams.get("include_booking") === "true";
    let resolvedBooking = null;

    if (includeBooking) {
      const bookingOptions = await resolveBookingOptions({
        tenantId: provider.tenantId,
        providerId: provider.id,
      });
      resolvedBooking = formatBookingForApi(bookingOptions);
    }

    // Fetch destination for reference
    const [destination] = await db
      .select({
        id: destinations.id,
        name: destinations.name,
        serviceLine: destinations.serviceLine,
        defaultBookingPhone: destinations.defaultBookingPhone,
        defaultBookingUrl: destinations.defaultBookingUrl,
      })
      .from(destinations)
      .where(eq(destinations.id, provider.destinationId))
      .limit(1);

    return NextResponse.json({
      provider,
      destination,
      resolved_booking: resolvedBooking,
    });
  } catch (err: any) {
    console.error("[api/providers/[id]] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch provider" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/providers/[id]
 * Update a provider
 */
export async function PATCH(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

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
    const db = getDb();

    // Get current state for audit
    const [current] = await db
      .select()
      .from(providers)
      .where(eq(providers.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Build update object
    const updates: Partial<typeof providers.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.display_name !== undefined) updates.displayName = body.display_name;
    if (body.credentials !== undefined) updates.credentials = body.credentials;
    if (body.specialty !== undefined) updates.specialty = body.specialty;
    if (body.is_active !== undefined) updates.isActive = body.is_active;
    if (body.accepts_new_patients !== undefined) updates.acceptsNewPatients = body.accepts_new_patients;
    if (body.scheduling_url !== undefined) updates.schedulingUrl = body.scheduling_url;
    if (body.photo_url !== undefined) updates.photoUrl = body.photo_url;
    if (body.bio !== undefined) updates.bio = body.bio;
    // Scheduling integration fields
    if (body.scheduling_provider !== undefined) updates.schedulingProvider = body.scheduling_provider;
    if (body.scheduling_resource_id !== undefined) updates.schedulingResourceId = body.scheduling_resource_id;
    if (body.scheduling_location_id !== undefined) updates.schedulingLocationId = body.scheduling_location_id;
    if (body.scheduling_profile !== undefined) updates.schedulingProfile = body.scheduling_profile;
    // Booking handoff fields
    if (body.booking_mode !== undefined) updates.bookingMode = body.booking_mode;
    if (body.booking_url !== undefined) updates.bookingUrl = body.booking_url;
    if (body.booking_phone !== undefined) updates.bookingPhone = body.booking_phone;
    if (body.booking_phone_display !== undefined) updates.bookingPhoneDisplay = body.booking_phone_display;

    const [updated] = await db
      .update(providers)
      .set(updates)
      .where(eq(providers.id, id))
      .returning();

    // Audit log - only log IDs
    await auditUpdate(
      "provider",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      { id: current.id },
      { id: updated.id, is_active: updated.isActive, accepts_new_patients: updated.acceptsNewPatients },
      current.tenantId
    );

    return NextResponse.json({ provider: updated });
  } catch (err: any) {
    console.error("[api/providers/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to update provider" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/providers/[id]
 * Delete a provider (hard delete)
 */
export async function DELETE(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;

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

    const db = getDb();

    // Get current state for audit
    const [current] = await db
      .select()
      .from(providers)
      .where(eq(providers.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }

    // Hard delete
    await db.delete(providers).where(eq(providers.id, id));

    // Audit log - only log ID
    await auditDelete(
      "provider",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      { id: current.id, destination_id: current.destinationId },
      current.tenantId
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[api/providers/[id]] DELETE error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to delete provider" },
      { status: 500 }
    );
  }
}

