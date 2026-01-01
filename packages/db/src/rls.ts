/**
 * Row-Level Security (RLS) Setup for Tenant Isolation
 *
 * This module provides SQL statements to enable RLS on all tenant-scoped tables.
 * RLS ensures that queries automatically filter by tenant_id, preventing
 * cross-tenant data access even if application code has bugs.
 *
 * Usage:
 * 1. Run the enableRLS() SQL in a migration
 * 2. Before each request, set the tenant context:
 *    SET app.current_tenant_id = '<tenant-uuid>';
 * 3. All subsequent queries will automatically filter by that tenant
 *
 * NOTE: The application user must NOT be a superuser, or RLS will be bypassed.
 * Create a separate "app" role with limited privileges.
 */

/**
 * Tables that require tenant isolation via RLS
 */
export const TENANT_SCOPED_TABLES = [
  "tenant_modules",
  "destinations",
  "zip_coverage",
  "bucket_rules",
  "routing_policies",
  "audit_events",
] as const;

/**
 * Generate SQL to enable RLS on all tenant-scoped tables
 */
export function generateEnableRlsSql(): string {
  const statements: string[] = [
    "-- Enable Row-Level Security for tenant isolation",
    "-- Run this as a superuser/migration user",
    "",
    "-- Create the application role if it doesn't exist",
    "DO $$ BEGIN",
    "  CREATE ROLE app_user WITH LOGIN PASSWORD 'CHANGE_ME_IN_PRODUCTION';",
    "EXCEPTION WHEN duplicate_object THEN",
    "  RAISE NOTICE 'Role app_user already exists';",
    "END $$;",
    "",
  ];

  // Enable RLS and create policies for each table
  for (const table of TENANT_SCOPED_TABLES) {
    statements.push(`-- RLS for ${table}`);
    statements.push(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`);
    statements.push(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY;`);
    statements.push("");

    // Policy: Users can only see rows where tenant_id matches the session variable
    statements.push(`DROP POLICY IF EXISTS ${table}_tenant_isolation ON ${table};`);
    statements.push(
      `CREATE POLICY ${table}_tenant_isolation ON ${table}`,
      `  FOR ALL`,
      `  TO app_user`,
      `  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)`,
      `  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);`
    );
    statements.push("");
  }

  // Grant privileges to app_user
  statements.push("-- Grant privileges to app_user");
  statements.push("GRANT USAGE ON SCHEMA public TO app_user;");
  statements.push("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;");
  statements.push("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;");

  return statements.join("\n");
}

/**
 * Generate SQL to set the tenant context for a session
 */
export function generateSetTenantSql(tenantId: string): string {
  // Validate UUID format to prevent injection
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(tenantId)) {
    throw new Error("Invalid tenant ID format");
  }
  return `SET app.current_tenant_id = '${tenantId}';`;
}

/**
 * Generate SQL to clear the tenant context
 */
export function generateClearTenantSql(): string {
  return "RESET app.current_tenant_id;";
}

