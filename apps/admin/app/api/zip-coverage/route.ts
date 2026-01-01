import { NextRequest, NextResponse } from "next/server";
import { getDb, zipCoverage, destinations } from "@/lib/db";
import { eq, and } from "drizzle-orm";
import { validateAuthHeader, type AdminUser } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

/**
 * GET /api/zip-coverage
 * List ZIP coverage entries, optionally filtered by tenant or ZIP
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const zip = request.nextUrl.searchParams.get("zip");
    const db = getDb();

    let result;

    if (tenantId && zip) {
      result = await db
        .select()
        .from(zipCoverage)
        .where(
          and(eq(zipCoverage.tenantId, tenantId), eq(zipCoverage.zip, zip))
        );
    } else if (tenantId) {
      result = await db
        .select()
        .from(zipCoverage)
        .where(eq(zipCoverage.tenantId, tenantId));
    } else {
      result = await db.select().from(zipCoverage).limit(1000);
    }

    return NextResponse.json({ zip_coverage: result });
  } catch (err: any) {
    console.error("[api/zip-coverage] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch ZIP coverage" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/zip-coverage
 * Create ZIP coverage entry or bulk import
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

    // Handle bulk import
    if (Array.isArray(body.entries)) {
      return handleBulkImport(request, user, body.tenant_id, body.entries);
    }

    // Single entry creation
    if (!body.tenant_id || !body.zip || !body.destination_id) {
      return NextResponse.json(
        { error: "Missing required fields: tenant_id, zip, destination_id" },
        { status: 400 }
      );
    }

    // Validate ZIP format
    const zipRegex = /^[0-9]{5}$/;
    if (!zipRegex.test(body.zip)) {
      return NextResponse.json(
        { error: "Invalid ZIP format. Must be 5 digits." },
        { status: 400 }
      );
    }

    const db = getDb();

    // Verify destination belongs to tenant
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

    const [newCoverage] = await db
      .insert(zipCoverage)
      .values({
        tenantId: body.tenant_id,
        zip: body.zip,
        destinationId: body.destination_id,
        isActive: body.is_active ?? true,
        createdBy: user.id !== "system" ? user.id : undefined,
      })
      .returning();

    // Audit log
    await logAuditEvent(
      "zip_coverage",
      newCoverage.id,
      "create",
      {
        user,
        ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
        userAgent: request.headers.get("user-agent") ?? undefined,
      },
      null,
      newCoverage,
      body.tenant_id
    );

    return NextResponse.json({ zip_coverage: newCoverage }, { status: 201 });
  } catch (err: any) {
    console.error("[api/zip-coverage] POST error:", err);
    return NextResponse.json(
      { error: err.message ?? "Failed to create ZIP coverage" },
      { status: 500 }
    );
  }
}

async function handleBulkImport(
  request: NextRequest,
  user: AdminUser,
  tenantId: string,
  entries: Array<{ zip: string; destination_id: string }>
) {
  if (!tenantId) {
    return NextResponse.json(
      { error: "tenant_id required for bulk import" },
      { status: 400 }
    );
  }

  const db = getDb();
  const results = {
    created: 0,
    skipped: 0,
    errors: [] as string[],
  };

  for (const entry of entries) {
    try {
      // Validate ZIP
      if (!/^[0-9]{5}$/.test(entry.zip)) {
        results.errors.push(`Invalid ZIP: ${entry.zip}`);
        results.skipped++;
        continue;
      }

      // Check for existing
      const existing = await db
        .select()
        .from(zipCoverage)
        .where(
          and(
            eq(zipCoverage.tenantId, tenantId),
            eq(zipCoverage.zip, entry.zip),
            eq(zipCoverage.destinationId, entry.destination_id)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        results.skipped++;
        continue;
      }

      await db.insert(zipCoverage).values({
        tenantId,
        zip: entry.zip,
        destinationId: entry.destination_id,
        isActive: true,
        createdBy: user.id !== "system" ? user.id : undefined,
      });

      results.created++;
    } catch (err: any) {
      results.errors.push(`Error for ZIP ${entry.zip}: ${err.message}`);
      results.skipped++;
    }
  }

  // Audit bulk import
  await logAuditEvent(
    "zip_coverage",
    null,
    "bulk_import",
    {
      user,
      ipAddress: request.headers.get("x-forwarded-for") ?? undefined,
      userAgent: request.headers.get("user-agent") ?? undefined,
    },
    null,
    { tenant_id: tenantId, ...results },
    tenantId
  );

  return NextResponse.json({ results }, { status: 201 });
}

