import { NextRequest, NextResponse } from "next/server";
import { getDb, destinations } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditCreate } from "@/lib/audit";
import { isValidServiceLine } from "@openscope/taxonomy";

/**
 * GET /api/destinations
 * List destinations, optionally filtered by tenant
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const db = getDb();

    let query = db.select().from(destinations);

    if (tenantId) {
      query = query.where(eq(destinations.tenantId, tenantId)) as typeof query;
    }

    const result = await query;
    return NextResponse.json({ destinations: result });
  } catch (err: any) {
    console.error("[api/destinations] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch destinations" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/destinations
 * Create a new destination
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
    if (!body.tenant_id || !body.name || !body.service_line) {
      return NextResponse.json(
        { error: "Missing required fields: tenant_id, name, service_line" },
        { status: 400 }
      );
    }

    // Validate service line
    if (!isValidServiceLine(body.service_line)) {
      return NextResponse.json(
        { error: `Invalid service_line: ${body.service_line}` },
        { status: 400 }
      );
    }

    const db = getDb();

    const [newDestination] = await db
      .insert(destinations)
      .values({
        tenantId: body.tenant_id,
        name: body.name,
        serviceLine: body.service_line,
        tags: body.tags ?? [],
        addressLine1: body.address_line1 ?? null,
        addressLine2: body.address_line2 ?? null,
        city: body.city ?? null,
        state: body.state ?? null,
        zip: body.zip ?? null,
        phone: body.phone ?? null,
        schedulingUrl: body.scheduling_url ?? null,
        smsTemplate: body.sms_template ?? null,
        hours: body.hours ?? null,
        isActive: body.is_active ?? true,
        priority: body.priority ?? "normal",
        requiresProviderSelection: body.requires_provider_selection ?? false,
        // Booking defaults
        defaultBookingPhone: body.default_booking_phone ?? null,
        defaultBookingPhoneDisplay: body.default_booking_phone_display ?? null,
        defaultBookingUrl: body.default_booking_url ?? null,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Audit log
    await auditCreate(
      "destination",
      newDestination.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      newDestination,
      body.tenant_id
    );

    return NextResponse.json({ destination: newDestination }, { status: 201 });
  } catch (err: any) {
    console.error("[api/destinations] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create destination" },
      { status: 500 }
    );
  }
}

