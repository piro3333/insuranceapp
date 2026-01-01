-- OpenScope Row-Level Security (RLS) for Tenant Isolation
--
-- This migration enables RLS on all tenant-scoped tables.
-- RLS ensures queries automatically filter by tenant_id, preventing
-- cross-tenant data access even if application code has bugs.
--
-- IMPORTANT: After running this migration, set the tenant context before queries:
--   SET app.current_tenant_id = '<tenant-uuid>';
--
-- NOTE: The application database user must NOT be a superuser, or RLS will be bypassed.

-- ============================================================================
-- Create application role (if not exists)
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user WITH LOGIN PASSWORD 'CHANGE_IN_PRODUCTION';
  END IF;
END
$$;

-- ============================================================================
-- Enable RLS on tenant_modules
-- ============================================================================

ALTER TABLE tenant_modules ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_modules FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_modules_tenant_isolation ON tenant_modules;
CREATE POLICY tenant_modules_tenant_isolation ON tenant_modules
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- Enable RLS on destinations
-- ============================================================================

ALTER TABLE destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE destinations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS destinations_tenant_isolation ON destinations;
CREATE POLICY destinations_tenant_isolation ON destinations
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- Enable RLS on zip_coverage
-- ============================================================================

ALTER TABLE zip_coverage ENABLE ROW LEVEL SECURITY;
ALTER TABLE zip_coverage FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS zip_coverage_tenant_isolation ON zip_coverage;
CREATE POLICY zip_coverage_tenant_isolation ON zip_coverage
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- Enable RLS on bucket_rules
-- ============================================================================

ALTER TABLE bucket_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE bucket_rules FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bucket_rules_tenant_isolation ON bucket_rules;
CREATE POLICY bucket_rules_tenant_isolation ON bucket_rules
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- Enable RLS on routing_policies
-- ============================================================================

ALTER TABLE routing_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE routing_policies FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS routing_policies_tenant_isolation ON routing_policies;
CREATE POLICY routing_policies_tenant_isolation ON routing_policies
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- ============================================================================
-- Enable RLS on audit_events (tenant-scoped events only)
-- ============================================================================

ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_events_tenant_isolation ON audit_events;
CREATE POLICY audit_events_tenant_isolation ON audit_events
  FOR ALL
  TO app_user
  USING (
    tenant_id IS NULL  -- Allow system-level events
    OR tenant_id = current_setting('app.current_tenant_id', true)::uuid
  )
  WITH CHECK (
    tenant_id IS NULL
    OR tenant_id = current_setting('app.current_tenant_id', true)::uuid
  );

-- ============================================================================
-- Grant privileges to app_user
-- ============================================================================

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- For future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_user;

