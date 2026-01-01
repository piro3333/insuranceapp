import { NextRequest, NextResponse } from "next/server";
import { getDb, auditEvents, tenants } from "@/lib/db";
import { eq, desc, and, gte } from "drizzle-orm";

/**
 * GET /api/audit
 * Query audit events with filtering
 */
export async function GET(request: NextRequest) {
  try {
    const tenantId = request.nextUrl.searchParams.get("tenant_id");
    const entityType = request.nextUrl.searchParams.get("entity_type");
    const entityId = request.nextUrl.searchParams.get("entity_id");
    const since = request.nextUrl.searchParams.get("since");
    const limit = parseInt(request.nextUrl.searchParams.get("limit") ?? "100");

    const db = getDb();

    // Build conditions
    const conditions = [];

    if (tenantId) {
      conditions.push(eq(auditEvents.tenantId, tenantId));
    }

    if (entityType) {
      conditions.push(eq(auditEvents.entityType, entityType));
    }

    if (entityId) {
      conditions.push(eq(auditEvents.entityId, entityId));
    }

    if (since) {
      const sinceDate = new Date(since);
      if (!isNaN(sinceDate.getTime())) {
        conditions.push(gte(auditEvents.createdAt, sinceDate));
      }
    }

    let query = db
      .select({
        event: auditEvents,
        tenant: {
          id: tenants.id,
          name: tenants.name,
        },
      })
      .from(auditEvents)
      .leftJoin(tenants, eq(auditEvents.tenantId, tenants.id))
      .orderBy(desc(auditEvents.createdAt))
      .limit(Math.min(limit, 1000));

    if (conditions.length > 0) {
      query = query.where(and(...conditions)) as typeof query;
    }

    const result = await query;

    return NextResponse.json({
      audit_events: result.map(({ event, tenant }) => ({
        ...event,
        tenant: tenant ?? null,
      })),
    });
  } catch (err: any) {
    console.error("[api/audit] GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch audit events" },
      { status: 500 }
    );
  }
}

