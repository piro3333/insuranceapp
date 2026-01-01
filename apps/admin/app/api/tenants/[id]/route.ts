import { NextRequest, NextResponse } from "next/server";
import { getDb, tenants } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditUpdate, auditDelete } from "@/lib/audit";

type RouteParams = { params: Promise<{ id: string }> };

/**
 * GET /api/tenants/[id]
 * Get a single tenant
 */
export async function GET(request: NextRequest, { params }: RouteParams) {
  try {
    const { id } = await params;
    const db = getDb();

    const result = await db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);

    if (!result[0]) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    return NextResponse.json({ tenant: result[0] });
  } catch (err: any) {
    console.error("[api/tenants/[id]] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch tenant" },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tenants/[id]
 * Update a tenant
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
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    // Build update object (only include provided fields)
    const updates: Partial<typeof tenants.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (body.name !== undefined) updates.name = body.name;
    if (body.contactEmail !== undefined) updates.contactEmail = body.contactEmail;
    if (body.customDomain !== undefined) updates.customDomain = body.customDomain;
    if (body.isActive !== undefined) updates.isActive = body.isActive;
    if (body.settings !== undefined) updates.settings = body.settings;

    const [updated] = await db
      .update(tenants)
      .set(updates)
      .where(eq(tenants.id, id))
      .returning();

    // Audit log
    await auditUpdate(
      "tenant",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      current,
      updated
    );

    return NextResponse.json({ tenant: updated });
  } catch (err: any) {
    console.error("[api/tenants/[id]] PATCH error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to update tenant" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/tenants/[id]
 * Deactivate a tenant (soft delete)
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
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);

    if (!current) {
      return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
    }

    // Soft delete - just mark as inactive
    await db
      .update(tenants)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(tenants.id, id));

    // Audit log
    await auditDelete(
      "tenant",
      id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      current
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[api/tenants/[id]] DELETE error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to deactivate tenant" },
      { status: 500 }
    );
  }
}

