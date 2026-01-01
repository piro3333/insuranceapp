-- Migration: Add scheduling integration support
--
-- Purpose: Enable read-only scheduling integration to show available
-- appointment times for matched providers.

-- ============================================================================
-- ALTER PROVIDERS: Add scheduling fields
-- ============================================================================

ALTER TABLE providers
ADD COLUMN IF NOT EXISTS scheduling_provider VARCHAR(32),
ADD COLUMN IF NOT EXISTS scheduling_resource_id VARCHAR(128),
ADD COLUMN IF NOT EXISTS scheduling_location_id VARCHAR(128),
ADD COLUMN IF NOT EXISTS scheduling_profile JSONB;

COMMENT ON COLUMN providers.scheduling_provider IS 
  'Scheduling system type: epic, cerner, athena, zocdoc, custom, none';
COMMENT ON COLUMN providers.scheduling_resource_id IS 
  'Provider ID in the external scheduling system';
COMMENT ON COLUMN providers.scheduling_location_id IS 
  'Location ID in the external scheduling system (optional)';
COMMENT ON COLUMN providers.scheduling_profile IS 
  'Additional scheduling metadata (department ID, visit types, etc.)';

-- ============================================================================
-- CREATE TENANT_SCHEDULING_CONFIGS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS tenant_scheduling_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE UNIQUE,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  provider VARCHAR(32) NOT NULL DEFAULT 'none',
  base_url VARCHAR(512),
  auth_method VARCHAR(32),
  auth_secret_ref VARCHAR(128),
  client_id VARCHAR(256),
  default_timezone VARCHAR(64) DEFAULT 'America/New_York',
  look_ahead_days VARCHAR(4) DEFAULT '14',
  config JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

-- Indexes
CREATE INDEX IF NOT EXISTS tenant_scheduling_configs_tenant_id_idx 
  ON tenant_scheduling_configs(tenant_id);
CREATE INDEX IF NOT EXISTS tenant_scheduling_configs_provider_idx 
  ON tenant_scheduling_configs(provider);

-- Comments
COMMENT ON TABLE tenant_scheduling_configs IS 
  'Tenant-level scheduling integration configuration. No secrets stored - only KeyVault references.';
COMMENT ON COLUMN tenant_scheduling_configs.auth_secret_ref IS 
  'Reference to secret in KeyVault (e.g., env var name), NOT the actual secret';

-- ============================================================================
-- ENABLE RLS ON TENANT_SCHEDULING_CONFIGS
-- ============================================================================

ALTER TABLE tenant_scheduling_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_scheduling_configs FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_scheduling_configs_tenant_isolation ON tenant_scheduling_configs;
CREATE POLICY tenant_scheduling_configs_tenant_isolation ON tenant_scheduling_configs
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Grant privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_scheduling_configs TO app_user;

