import { eq, and, sql } from "drizzle-orm";
import type { Database } from "./client";
import { tenants } from "./schema/tenants";

/**
 * Tenant Resolution and Isolation Utilities
 *
 * This module provides safe, tenant-scoped query patterns.
 * All queries should use these helpers to ensure tenant isolation.
 */

/**
 * Resolve tenant from subdomain slug
 */
export async function getTenantBySlug(
  db: Database,
  slug: string
): Promise<{ id: string; name: string; isActive: boolean } | null> {
  const result = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      isActive: tenants.isActive,
    })
    .from(tenants)
    .where(eq(tenants.slug, slug.toLowerCase()))
    .limit(1);

  return result[0] ?? null;
}

/**
 * Resolve tenant from custom domain
 */
export async function getTenantByDomain(
  db: Database,
  domain: string
): Promise<{ id: string; name: string; slug: string; isActive: boolean } | null> {
  const result = await db
    .select({
      id: tenants.id,
      name: tenants.name,
      slug: tenants.slug,
      isActive: tenants.isActive,
    })
    .from(tenants)
    .where(eq(tenants.customDomain, domain.toLowerCase()))
    .limit(1);

  return result[0] ?? null;
}

/**
 * Set the RLS tenant context for the current connection.
 * Call this at the start of each request after resolving the tenant.
 *
 * Note: This requires RLS to be enabled on the database.
 * If RLS is not enabled, this is a no-op but tenant isolation
 * must be enforced at the application level.
 */
export async function setTenantContext(db: Database, tenantId: string): Promise<void> {
  // Validate UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(tenantId)) {
    throw new Error("Invalid tenant ID format");
  }

  await db.execute(sql`SET app.current_tenant_id = ${tenantId}`);
}

/**
 * Clear the RLS tenant context.
 * Call this at the end of each request or on error.
 */
export async function clearTenantContext(db: Database): Promise<void> {
  await db.execute(sql`RESET app.current_tenant_id`);
}

/**
 * Create a tenant-scoped where clause for manual queries.
 * Use this when you need explicit tenant filtering without RLS.
 */
export function tenantScope<T extends { tenantId: unknown }>(
  table: T,
  tenantId: string
) {
  return eq(table.tenantId as any, tenantId);
}

/**
 * Tenant context for request handling
 */
export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
}

/**
 * Validate that a resource belongs to the expected tenant.
 * Throws if there's a mismatch (defense in depth).
 */
export function assertTenantOwnership(
  resourceTenantId: string | null | undefined,
  expectedTenantId: string,
  resourceType: string,
  resourceId: string
): void {
  if (resourceTenantId !== expectedTenantId) {
    // Log the attempt (but not the actual tenant IDs in production)
    console.error(
      `[security] Tenant isolation violation attempt: ${resourceType}/${resourceId}`
    );
    throw new Error("Access denied: resource not found");
  }
}

