import { NextRequest, NextResponse } from "next/server";
import { getDb, bucketRules } from "@/lib/db";
import { eq } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { auditCreate } from "@/lib/audit";
import { isValidBucket, isValidServiceLine } from "@openscope/taxonomy";

/**
 * GET /api/bucket-rules
 * List bucket rules, optionally filtered by tenant
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const db = getDb();

    let query = db.select().from(bucketRules);

    if (tenantId) {
      query = query.where(eq(bucketRules.tenantId, tenantId)) as typeof query;
    }

    const result = await query;
    return NextResponse.json({ bucket_rules: result });
  } catch (err: any) {
    console.error("[api/bucket-rules] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch bucket rules" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/bucket-rules
 * Create a new bucket rule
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
    if (!body.tenant_id || !body.bucket || !body.preferred_service_lines) {
      return NextResponse.json(
        {
          error:
            "Missing required fields: tenant_id, bucket, preferred_service_lines",
        },
        { status: 400 }
      );
    }

    // Validate bucket
    if (!isValidBucket(body.bucket)) {
      return NextResponse.json(
        { error: `Invalid bucket: ${body.bucket}` },
        { status: 400 }
      );
    }

    // Validate service lines
    if (!Array.isArray(body.preferred_service_lines)) {
      return NextResponse.json(
        { error: "preferred_service_lines must be an array" },
        { status: 400 }
      );
    }

    for (const sl of body.preferred_service_lines) {
      if (!isValidServiceLine(sl)) {
        return NextResponse.json(
          { error: `Invalid service_line: ${sl}` },
          { status: 400 }
        );
      }
    }

    const db = getDb();

    const [newRule] = await db
      .insert(bucketRules)
      .values({
        tenantId: body.tenant_id,
        bucket: body.bucket,
        preferredServiceLines: body.preferred_service_lines,
        priority: body.priority ?? 100,
        zipOverrides: body.zip_overrides ?? [],
        matchTags: body.match_tags ?? [],
        matchConditions: body.match_conditions ?? [],
        isActive: body.is_active ?? true,
        description: body.description ?? null,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Audit log
    await auditCreate(
      "bucket_rule",
      newRule.id,
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      newRule,
      body.tenant_id
    );

    return NextResponse.json({ bucket_rule: newRule }, { status: 201 });
  } catch (err: any) {
    console.error("[api/bucket-rules] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create bucket rule" },
      { status: 500 }
    );
  }
}

