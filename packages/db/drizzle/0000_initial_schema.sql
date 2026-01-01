-- OpenScope Routing Infrastructure Schema
-- Generated for Drizzle ORM migrations

-- ============================================================================
-- TENANTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(63) NOT NULL UNIQUE,
  name VARCHAR(255) NOT NULL,
  custom_domain VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT true,
  settings JSONB DEFAULT '{}',
  contact_email VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS tenants_slug_idx ON tenants(slug);
CREATE INDEX IF NOT EXISTS tenants_custom_domain_idx ON tenants(custom_domain);
CREATE INDEX IF NOT EXISTS tenants_is_active_idx ON tenants(is_active);

-- ============================================================================
-- TENANT MODULES
-- ============================================================================

CREATE TABLE IF NOT EXISTS tenant_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  module_key VARCHAR(64) NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT false,
  config JSONB DEFAULT '{}',
  enabled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(tenant_id, module_key)
);

CREATE INDEX IF NOT EXISTS tenant_modules_tenant_id_idx ON tenant_modules(tenant_id);
CREATE INDEX IF NOT EXISTS tenant_modules_module_key_idx ON tenant_modules(module_key);

-- ============================================================================
-- DESTINATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  service_line VARCHAR(64) NOT NULL,
  tags JSONB DEFAULT '[]',
  address_line1 VARCHAR(255),
  address_line2 VARCHAR(255),
  city VARCHAR(128),
  state VARCHAR(2),
  zip VARCHAR(10),
  phone VARCHAR(32),
  scheduling_url TEXT,
  sms_template TEXT,
  hours JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  priority VARCHAR(16) DEFAULT 'normal',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS destinations_tenant_id_idx ON destinations(tenant_id);
CREATE INDEX IF NOT EXISTS destinations_service_line_idx ON destinations(service_line);
CREATE INDEX IF NOT EXISTS destinations_zip_idx ON destinations(zip);
CREATE INDEX IF NOT EXISTS destinations_is_active_idx ON destinations(is_active);
CREATE INDEX IF NOT EXISTS destinations_tenant_service_line_idx ON destinations(tenant_id, service_line);

-- ============================================================================
-- ZIP COVERAGE
-- ============================================================================

CREATE TABLE IF NOT EXISTS zip_coverage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  zip VARCHAR(5) NOT NULL,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID,
  UNIQUE(tenant_id, zip, destination_id)
);

CREATE INDEX IF NOT EXISTS zip_coverage_tenant_id_idx ON zip_coverage(tenant_id);
CREATE INDEX IF NOT EXISTS zip_coverage_zip_idx ON zip_coverage(zip);
CREATE INDEX IF NOT EXISTS zip_coverage_destination_id_idx ON zip_coverage(destination_id);
CREATE INDEX IF NOT EXISTS zip_coverage_tenant_zip_idx ON zip_coverage(tenant_id, zip);

-- ============================================================================
-- BUCKET RULES
-- ============================================================================

CREATE TABLE IF NOT EXISTS bucket_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  bucket VARCHAR(64) NOT NULL,
  preferred_service_lines JSONB NOT NULL,
  priority INTEGER NOT NULL DEFAULT 100,
  zip_overrides JSONB DEFAULT '[]',
  match_tags JSONB DEFAULT '[]',
  match_conditions JSONB DEFAULT '[]',
  is_active BOOLEAN NOT NULL DEFAULT true,
  description VARCHAR(512),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS bucket_rules_tenant_id_idx ON bucket_rules(tenant_id);
CREATE INDEX IF NOT EXISTS bucket_rules_bucket_idx ON bucket_rules(bucket);
CREATE INDEX IF NOT EXISTS bucket_rules_tenant_bucket_idx ON bucket_rules(tenant_id, bucket);
CREATE INDEX IF NOT EXISTS bucket_rules_priority_idx ON bucket_rules(priority);

-- ============================================================================
-- ROUTING POLICIES
-- ============================================================================

CREATE TABLE IF NOT EXISTS routing_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  name VARCHAR(128) NOT NULL DEFAULT 'Default Policy',
  default_fallback_chain JSONB NOT NULL,
  emergency_fallback_chain JSONB NOT NULL,
  emergency_policy JSONB NOT NULL,
  allow_external_emergency BOOLEAN NOT NULL DEFAULT false,
  max_destinations VARCHAR(8) DEFAULT '3',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID
);

CREATE INDEX IF NOT EXISTS routing_policies_tenant_id_idx ON routing_policies(tenant_id);
CREATE INDEX IF NOT EXISTS routing_policies_is_active_idx ON routing_policies(is_active);
CREATE INDEX IF NOT EXISTS routing_policies_tenant_active_idx ON routing_policies(tenant_id, is_active);

-- ============================================================================
-- AUDIT EVENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
  event_type VARCHAR(128) NOT NULL,
  entity_type VARCHAR(64) NOT NULL,
  entity_id UUID,
  action VARCHAR(32) NOT NULL,
  actor_id UUID,
  actor_email VARCHAR(255),
  actor_type VARCHAR(32) NOT NULL DEFAULT 'admin',
  before_state JSONB,
  after_state JSONB,
  metadata JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS audit_events_tenant_id_idx ON audit_events(tenant_id);
CREATE INDEX IF NOT EXISTS audit_events_event_type_idx ON audit_events(event_type);
CREATE INDEX IF NOT EXISTS audit_events_entity_type_idx ON audit_events(entity_type);
CREATE INDEX IF NOT EXISTS audit_events_entity_id_idx ON audit_events(entity_id);
CREATE INDEX IF NOT EXISTS audit_events_actor_id_idx ON audit_events(actor_id);
CREATE INDEX IF NOT EXISTS audit_events_created_at_idx ON audit_events(created_at);
CREATE INDEX IF NOT EXISTS audit_events_tenant_created_idx ON audit_events(tenant_id, created_at);
CREATE INDEX IF NOT EXISTS audit_events_entity_created_idx ON audit_events(entity_type, entity_id, created_at);

