import { NextRequest, NextResponse } from "next/server";
import { getDb, tenants, routingPolicies } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditCreate } from "@/lib/audit";
import {
  DEFAULT_FALLBACK_CHAIN,
  DEFAULT_EMERGENCY_CHAIN,
  DEFAULT_EMERGENCY_POLICY,
} from "@openscope/db/schema";

/**
 * GET /api/tenants
 * List all tenants
 */
export async function GET(request: NextRequest) {
  try {
    const db = getDb();
    const result = await db.select().from(tenants);
    return NextResponse.json({ tenants: result });
  } catch (err: any) {
    console.error("[api/tenants] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch tenants" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/tenants
 * Create a new tenant
 */
export async function POST(request: NextRequest) {
  try {
    // For now, skip auth in development - placeholder
    const authHeader = request.headers.get("authorization");
    let user: AdminUser = {
      id: "system",
      email: "admin@openscope.health",
      name: "System Admin",
      role: "super_admin",
    };

    // In production, validate auth
    if (process.env.NODE_ENV === "production" && authHeader) {
      const authUser = validateAuthHeader(authHeader);
      if (!authUser) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      user = authUser;
    }

    const body = await request.json();

    // Validate required fields
    if (!body.name || !body.slug) {
      return NextResponse.json(
        { error: "Missing required fields: name, slug" },
        { status: 400 }
      );
    }

    // Validate slug format
    const slugRegex = /^[a-z0-9][a-z0-9-]*[a-z0-9]$/;
    if (!slugRegex.test(body.slug)) {
      return NextResponse.json(
        { error: "Invalid slug format. Use lowercase letters, numbers, and hyphens." },
        { status: 400 }
      );
    }

    const db = getDb();

    // Check for duplicate slug
    const existing = await db
      .select()
      .from(tenants)
      .where(eq(tenants.slug, body.slug.toLowerCase()))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A tenant with this slug already exists" },
        { status: 409 }
      );
    }

    // Create tenant
    const [newTenant] = await db
      .insert(tenants)
      .values({
        name: body.name,
        slug: body.slug.toLowerCase(),
        contactEmail: body.contactEmail ?? null,
        customDomain: body.customDomain ?? null,
        isActive: true,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Create default routing policy for the tenant
    await db.insert(routingPolicies).values({
      tenantId: newTenant.id,
      name: "Default Policy",
      defaultFallbackChain: DEFAULT_FALLBACK_CHAIN,
      emergencyFallbackChain: DEFAULT_EMERGENCY_CHAIN,
      emergencyPolicy: DEFAULT_EMERGENCY_POLICY,
      isActive: true,
      createdBy: user.id !== "system" ? user.id : undefined,
    });

    // Audit log
    await auditCreate(
      "tenant",
      newTenant.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      newTenant
    );

    return NextResponse.json({ tenant: newTenant }, { status: 201 });
  } catch (err: any) {
    console.error("[api/tenants] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create tenant" },
      { status: 500 }
    );
  }
}

