/**
 * Admin Authentication - Placeholder
 *
 * This module provides a placeholder authentication layer
 * that can be swapped to Azure AD/Entra ID later.
 *
 * Current implementation:
 * - Simple shared secret for internal admin access
 * - Set via ADMIN_SECRET environment variable
 * - Check Authorization header: "Bearer <ADMIN_SECRET>"
 *
 * Future: Replace with next-auth + Azure AD provider
 */

import { cookies } from "next/headers";

/**
 * Admin user context (placeholder structure)
 */
export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: "super_admin" | "tenant_admin";
  /** For tenant_admin, which tenant they belong to */
  tenantId?: string;
}

/**
 * Check if the request is authenticated.
 * Returns the admin user if authenticated, null otherwise.
 *
 * Current: Check for ADMIN_SECRET in Authorization header or cookie
 * Future: Validate JWT from Azure AD
 */
export async function getAdminUser(): Promise<AdminUser | null> {
  // Check cookie first (for browser sessions)
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("admin_session")?.value;

  if (sessionToken) {
    const adminSecret = process.env.ADMIN_SECRET;
    if (adminSecret && sessionToken === adminSecret) {
      return {
        id: "system",
        email: "admin@openscope.health",
        name: "System Admin",
        role: "super_admin",
      };
    }
  }

  return null;
}

/**
 * Validate Authorization header for API routes.
 */
export function validateAuthHeader(authHeader: string | null): AdminUser | null {
  if (!authHeader) return null;

  const adminSecret = process.env.ADMIN_SECRET;
  if (!adminSecret) {
    console.error("[auth] ADMIN_SECRET not configured");
    return null;
  }

  // Check Bearer token
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7);
    if (token === adminSecret) {
      return {
        id: "system",
        email: "admin@openscope.health",
        name: "System Admin",
        role: "super_admin",
      };
    }
  }

  return null;
}

/**
 * Require authentication - throws if not authenticated.
 */
export async function requireAuth(): Promise<AdminUser> {
  const user = await getAdminUser();
  if (!user) {
    throw new Error("Unauthorized");
  }
  return user;
}

/**
 * Check if user can access a specific tenant.
 */
export function canAccessTenant(user: AdminUser, tenantId: string): boolean {
  if (user.role === "super_admin") return true;
  if (user.role === "tenant_admin" && user.tenantId === tenantId) return true;
  return false;
}

