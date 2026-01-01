-- Migration: Add providers table and requires_provider_selection to destinations
-- 
-- Purpose: Support provider selection for appointment-based destinations (PCP, specialty)
-- while keeping UC/ER/AC as facility-only.

-- ============================================================================
-- ALTER DESTINATIONS: Add requires_provider_selection
-- ============================================================================

ALTER TABLE destinations
ADD COLUMN IF NOT EXISTS requires_provider_selection BOOLEAN NOT NULL DEFAULT false;

-- Set defaults based on service line
-- UC, ER, Access Center → false (facility-only)
-- PCP, Specialty, Behavioral Health → true (appointment-based)
UPDATE destinations
SET requires_provider_selection = true
WHERE service_line IN ('primary_care', 'specialty', 'behavioral_health');

COMMENT ON COLUMN destinations.requires_provider_selection IS 
  'If true, fetch and display providers for this destination. If false, show facility info only.';

-- ============================================================================
-- CREATE PROVIDERS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  display_name VARCHAR(255) NOT NULL,
  credentials VARCHAR(32),
  specialty VARCHAR(128),
  is_active BOOLEAN NOT NULL DEFAULT true,
  accepts_new_patients BOOLEAN NOT NULL DEFAULT true,
  scheduling_url TEXT,
  photo_url TEXT,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

-- Indexes
CREATE INDEX IF NOT EXISTS providers_tenant_id_idx ON providers(tenant_id);
CREATE INDEX IF NOT EXISTS providers_destination_id_idx ON providers(destination_id);
CREATE INDEX IF NOT EXISTS providers_is_active_idx ON providers(is_active);
CREATE INDEX IF NOT EXISTS providers_accepts_new_idx ON providers(accepts_new_patients);
CREATE INDEX IF NOT EXISTS providers_tenant_destination_idx ON providers(tenant_id, destination_id);

-- Comments
COMMENT ON TABLE providers IS 
  'Individual healthcare providers for appointment-based destinations. NOT used in routing logic.';
COMMENT ON COLUMN providers.destination_id IS 
  'The destination this provider belongs to. Only meaningful when destination.requires_provider_selection = true.';

-- ============================================================================
-- ENABLE RLS ON PROVIDERS
-- ============================================================================

ALTER TABLE providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE providers FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS providers_tenant_isolation ON providers;
CREATE POLICY providers_tenant_isolation ON providers
  FOR ALL
  TO app_user
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

-- Grant privileges
GRANT SELECT, INSERT, UPDATE, DELETE ON providers TO app_user;

