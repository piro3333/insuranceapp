import { NextRequest, NextResponse } from "next/server";
import { getDb, routingPolicies } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditUpdate } from "@/lib/audit";

/**
 * GET /api/routing-policy
 * Get the active routing policy for a tenant
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");

    if (!tenantId) {
      return NextResponse.json(
        { error: "tenant_id is required" },
        { status: 400 }
      );
    }

    const db = getDb();

    const [policy] = await db
      .select()
      .from(routingPolicies)
      .where(
        and(
          eq(routingPolicies.tenantId, tenantId),
          eq(routingPolicies.isActive, true)
        )
      )
      .limit(1);

    if (!policy) {
      return NextResponse.json(
        { error: "No active routing policy found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ routing_policy: policy });
  } catch (err: any) {
    console.error("[api/routing-policy] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch routing policy" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/routing-policy
 * Update the active routing policy for a tenant
 */
export async function PATCH(request: NextRequest) {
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
        { error: "tenant_id is required" },
        { status: 400 }
      );
    }

    const db = getDb();

    // Get current policy
    const [current] = await db
      .select()
      .from(routingPolicies)
      .where(
        and(
          eq(routingPolicies.tenantId, body.tenant_id),
          eq(routingPolicies.isActive, true)
        )
      )
      .limit(1);

    if (!current) {
      return NextResponse.json(
        { error: "No active routing policy found" },
        { status: 404 }
      );
    }

    // Build update object
    const updates: Partial<typeof routingPolicies.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.name !== undefined) updates.name = body.name;
    if (body.default_fallback_chain !== undefined) {
      updates.defaultFallbackChain = body.default_fallback_chain;
    }
    if (body.emergency_fallback_chain !== undefined) {
      updates.emergencyFallbackChain = body.emergency_fallback_chain;
    }
    if (body.emergency_policy !== undefined) {
      updates.emergencyPolicy = body.emergency_policy;
    }
    if (body.allow_external_emergency !== undefined) {
      updates.allowExternalEmergency = body.allow_external_emergency;
    }
    if (body.max_destinations !== undefined) {
      updates.maxDestinations = body.max_destinations.toString();
    }

    const [updated] = await db
      .update(routingPolicies)
      .set(updates)
      .where(eq(routingPolicies.id, current.id))
      .returning();

    // Audit log
    await auditUpdate(
      "routing_policy",
      current.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      current,
      updated,
      body.tenant_id
    );

    return NextResponse.json({ routing_policy: updated });
  } catch (err: any) {
    console.error("[api/routing-policy] PATCH error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to update routing policy" },
      { status: 500 }
    );
  }
}

