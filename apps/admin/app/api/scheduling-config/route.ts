import { NextRequest, NextResponse } from "next/server";
import { getDb, tenants, tenantSchedulingConfigs } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditCreate, auditUpdate } from "@/lib/audit";

/**
 * GET /api/scheduling-config
 * List all tenant scheduling configurations
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const db = getDb();

    // Get all configs with tenant info
    const configs = await db
      .select({
        config: tenantSchedulingConfigs,
        tenant: {
          id: tenants.id,
          name: tenants.name,
          slug: tenants.slug,
        },
      })
      .from(tenantSchedulingConfigs)
      .innerJoin(tenants, eq(tenantSchedulingConfigs.tenantId, tenants.id))
      .where(tenantId ? eq(tenantSchedulingConfigs.tenantId, tenantId) : undefined);

    return NextResponse.json({
      configs: configs.map((c) => ({
        ...c.config,
        tenant: c.tenant,
      })),
    });
  } catch (err: any) {
    console.error("[api/scheduling-config] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch scheduling configs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/scheduling-config
 * Create a new tenant scheduling configuration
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

    if (!body.tenant_id) {
      return NextResponse.json(
        { error: "Missing required field: tenant_id" },
        { status: 400 }
      );
    }

    const db = getDb();

    // Check if config already exists for this tenant
    const [existing] = await db
      .select()
      .from(tenantSchedulingConfigs)
      .where(eq(tenantSchedulingConfigs.tenantId, body.tenant_id))
      .limit(1);

    if (existing) {
      return NextResponse.json(
        { error: "Scheduling config already exists for this tenant. Use PATCH to update." },
        { status: 409 }
      );
    }

    const [newConfig] = await db
      .insert(tenantSchedulingConfigs)
      .values({
        tenantId: body.tenant_id,
        isEnabled: body.is_enabled ?? false,
        provider: body.provider ?? "none",
        baseUrl: body.base_url ?? null,
        authMethod: body.auth_method ?? null,
        authSecretRef: body.auth_secret_ref ?? null,
        clientId: body.client_id ?? null,
        defaultTimezone: body.default_timezone ?? "America/New_York",
        lookAheadDays: body.look_ahead_days ?? "14",
        config: body.config ?? null,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Audit log - no secrets
    await auditCreate(
      "tenant_scheduling_config",
      newConfig.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      {
        id: newConfig.id,
        provider: newConfig.provider,
        is_enabled: newConfig.isEnabled,
      },
      body.tenant_id
    );

    return NextResponse.json({ config: newConfig }, { status: 201 });
  } catch (err: any) {
    console.error("[api/scheduling-config] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create scheduling config" },
      { status: 500 }
    );
  }
}

