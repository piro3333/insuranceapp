import { NextRequest, NextResponse } from "next/server";
import { getDb, tenantSchedulingConfigs } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditUpdate } from "@/lib/audit";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/scheduling-config/[id]
 * Get a single scheduling config
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const [config] = await db
      .select()
      .from(tenantSchedulingConfigs)
      .where(eq(tenantSchedulingConfigs.id, id))
      .limit(1);

    if (!config) {
      return NextResponse.json({ error: "Config not found" }, { status: 404 });
    }

    return NextResponse.json({ config });
  } catch (err: any) {
    console.error("[api/scheduling-config/[id]] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch config" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/scheduling-config/[id]
 * Update a scheduling config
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

    // Get current state
    const [current] = await db
      .select()
      .from(tenantSchedulingConfigs)
      .where(eq(tenantSchedulingConfigs.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Config not found" }, { status: 404 });
    }

    // Build update object
    const updates: Partial<typeof tenantSchedulingConfigs.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.is_enabled !== undefined) updates.isEnabled = body.is_enabled;
    if (body.provider !== undefined) updates.provider = body.provider;
    if (body.base_url !== undefined) updates.baseUrl = body.base_url;
    if (body.auth_method !== undefined) updates.authMethod = body.auth_method;
    if (body.auth_secret_ref !== undefined) updates.authSecretRef = body.auth_secret_ref;
    if (body.client_id !== undefined) updates.clientId = body.client_id;
    if (body.default_timezone !== undefined) updates.defaultTimezone = body.default_timezone;
    if (body.look_ahead_days !== undefined) updates.lookAheadDays = body.look_ahead_days;
    if (body.config !== undefined) updates.config = body.config;

    const [updated] = await db
      .update(tenantSchedulingConfigs)
      .set(updates)
      .where(eq(tenantSchedulingConfigs.id, id))
      .returning();

    // Audit log - no secrets
    await auditUpdate(
      "tenant_scheduling_config",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      { id: current.id, provider: current.provider, is_enabled: current.isEnabled },
      { id: updated.id, provider: updated.provider, is_enabled: updated.isEnabled },
      current.tenantId
    );

    return NextResponse.json({ config: updated });
  } catch (err: any) {
    console.error("[api/scheduling-config/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to update config" },
      { status: 500 }
    );
  }
}

