import { eq } from "drizzle-orm";
import { tenants } from "@openscope/db/schema";
import type { Database } from "./db";

/**
 * Tenant resolution and context management for routing API.
 */

export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  isActive: boolean;
}

/**
 * Resolve tenant from subdomain slug.
 * Returns null if tenant not found or inactive.
 */
export async function resolveTenant(
  db: Database,
  slug: string
): Promise<TenantContext | null> {
  const result = await db
    .select({
      id: tenants.id,
      slug: tenants.slug,
      name: tenants.name,
      isActive: tenants.isActive,
    })
    .from(tenants)
    .where(eq(tenants.slug, slug.toLowerCase()))
    .limit(1);

  const tenant = result[0];
  if (!tenant) return null;

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
    isActive: tenant.isActive,
  };
}

/**
 * Resolve tenant from tenant ID.
 */
export async function resolveTenantById(
  db: Database,
  tenantId: string
): Promise<TenantContext | null> {
  // Validate UUID format
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(tenantId)) {
    return null;
  }

  const result = await db
    .select({
      id: tenants.id,
      slug: tenants.slug,
      name: tenants.name,
      isActive: tenants.isActive,
    })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .limit(1);

  const tenant = result[0];
  if (!tenant) return null;

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
    isActive: tenant.isActive,
  };
}

/**
 * Extract tenant slug from request hostname.
 * Expected format: {slug}.openscope.com or {slug}.localhost:port
 */
export function extractTenantSlug(host: string): string | null {
  if (!host) return null;

  // Remove port if present
  const hostWithoutPort = host.split(":")[0];

  // Check for subdomain pattern
  const parts = hostWithoutPort.split(".");

  // Need at least 2 parts for subdomain (e.g., acme.localhost or acme.openscope.com)
  if (parts.length < 2) return null;

  // Skip if it's the main domain (no subdomain)
  if (parts.length === 2 && (parts[1] === "com" || parts[1] === "health")) {
    return null;
  }

  // First part is the subdomain (tenant slug)
  const slug = parts[0];

  // Skip common non-tenant subdomains
  const skipSubdomains = ["www", "api", "admin", "app", "staging", "dev"];
  if (skipSubdomains.includes(slug.toLowerCase())) {
    return null;
  }

  return slug.toLowerCase();
}

