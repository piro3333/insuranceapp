import { NextRequest, NextResponse } from "next/server";
import { getDb, destinations } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditUpdate, auditDelete } from "@/lib/audit";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/destinations/[id]
 * Get a single destination
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const [destination] = await db
      .select()
      .from(destinations)
      .where(eq(destinations.id, id))
      .limit(1);

    if (!destination) {
      return NextResponse.json({ error: "Destination not found" }, { status: 404 });
    }

    return NextResponse.json({ destination });
  } catch (err: any) {
    console.error("[api/destinations/[id]] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch destination" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/destinations/[id]
 * Update a destination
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
      .from(destinations)
      .where(eq(destinations.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Destination not found" }, { status: 404 });
    }

    // Build update object
    const updates: Partial<typeof destinations.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.name !== undefined) updates.name = body.name;
    if (body.service_line !== undefined) updates.serviceLine = body.service_line;
    if (body.tags !== undefined) updates.tags = body.tags;
    if (body.address_line1 !== undefined) updates.addressLine1 = body.address_line1;
    if (body.address_line2 !== undefined) updates.addressLine2 = body.address_line2;
    if (body.city !== undefined) updates.city = body.city;
    if (body.state !== undefined) updates.state = body.state;
    if (body.zip !== undefined) updates.zip = body.zip;
    if (body.phone !== undefined) updates.phone = body.phone;
    if (body.scheduling_url !== undefined) updates.schedulingUrl = body.scheduling_url;
    if (body.sms_template !== undefined) updates.smsTemplate = body.sms_template;
    if (body.hours !== undefined) updates.hours = body.hours;
    if (body.is_active !== undefined) updates.isActive = body.is_active;
    if (body.priority !== undefined) updates.priority = body.priority;
    if (body.requires_provider_selection !== undefined) {
      updates.requiresProviderSelection = body.requires_provider_selection;
    }
    // Booking defaults
    if (body.default_booking_phone !== undefined) updates.defaultBookingPhone = body.default_booking_phone;
    if (body.default_booking_phone_display !== undefined) updates.defaultBookingPhoneDisplay = body.default_booking_phone_display;
    if (body.default_booking_url !== undefined) updates.defaultBookingUrl = body.default_booking_url;

    const [updated] = await db
      .update(destinations)
      .set(updates)
      .where(eq(destinations.id, id))
      .returning();

    // Audit log
    await auditUpdate(
      "destination",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      current,
      updated,
      current.tenantId
    );

    return NextResponse.json({ destination: updated });
  } catch (err: any) {
    console.error("[api/destinations/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to update destination" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/destinations/[id]
 * Delete a destination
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
      .from(destinations)
      .where(eq(destinations.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Destination not found" }, { status: 404 });
    }

    // Hard delete
    await db.delete(destinations).where(eq(destinations.id, id));

    // Audit log
    await auditDelete(
      "destination",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      current,
      current.tenantId
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[api/destinations/[id]] DELETE error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to delete destination" },
      { status: 500 }
    );
  }
}

