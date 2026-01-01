// Database client
export { getPool, getDb, closePool, type Database } from "./client";

// Schema exports
export * from "./schema";

// RLS utilities
export {
  TENANT_SCOPED_TABLES,
  generateEnableRlsSql,
  generateSetTenantSql,
  generateClearTenantSql,
} from "./rls";

// Tenant utilities
export {
  getTenantBySlug,
  getTenantByDomain,
  setTenantContext,
  clearTenantContext,
  tenantScope,
  assertTenantOwnership,
  type TenantContext,
} from "./tenant";
