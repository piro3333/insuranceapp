-- Migration: Add booking handoff fields
--
-- Purpose: Enable booking handoff per provider with configurable
-- online/phone modes and fallback to destination defaults.

-- ============================================================================
-- ALTER DESTINATIONS: Add default booking fields
-- ============================================================================

ALTER TABLE destinations
ADD COLUMN IF NOT EXISTS default_booking_phone VARCHAR(32),
ADD COLUMN IF NOT EXISTS default_booking_phone_display VARCHAR(32),
ADD COLUMN IF NOT EXISTS default_booking_url TEXT;

COMMENT ON COLUMN destinations.default_booking_phone IS 
  'Default booking phone for this clinic/destination. Providers inherit this.';
COMMENT ON COLUMN destinations.default_booking_url IS 
  'Default online booking URL for this clinic. Providers inherit this.';

-- ============================================================================
-- ALTER PROVIDERS: Add booking fields
-- ============================================================================

ALTER TABLE providers
ADD COLUMN IF NOT EXISTS booking_mode VARCHAR(16) DEFAULT 'phone',
ADD COLUMN IF NOT EXISTS booking_url TEXT,
ADD COLUMN IF NOT EXISTS booking_phone VARCHAR(32),
ADD COLUMN IF NOT EXISTS booking_phone_display VARCHAR(32);

COMMENT ON COLUMN providers.booking_mode IS 
  'Booking mode: online (deep link), phone (call to book), none (no booking)';
COMMENT ON COLUMN providers.booking_url IS 
  'Deep link to provider scheduling page. Can be adapter-generated or explicit.';
COMMENT ON COLUMN providers.booking_phone IS 
  'Phone number for booking. Falls back to destination default.';

-- ============================================================================
-- INDEX for booking queries
-- ============================================================================

CREATE INDEX IF NOT EXISTS providers_booking_mode_idx ON providers(booking_mode);

