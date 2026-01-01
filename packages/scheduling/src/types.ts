/**
 * Scheduling Service Types
 *
 * Standardized types for scheduling integration across different
 * scheduling systems (Epic, Cerner, Athena, etc.)
 */

// =============================================================================
// Slot Types
// =============================================================================

/**
 * A single available appointment slot
 */
export interface AppointmentSlot {
  /** Unique identifier for the slot (from the scheduling system) */
  slotId?: string;
  /** Start time in ISO 8601 format */
  startTime: string;
  /** End time in ISO 8601 format */
  endTime: string;
  /** Duration in minutes */
  durationMinutes: number;
  /** IANA timezone (e.g., "America/New_York") */
  timezone: string;
  /** Direct booking URL (if available) */
  bookingUrl?: string;
  /** Location name (if multi-location provider) */
  locationName?: string;
  /** Location address */
  locationAddress?: string;
  /** Visit type name */
  visitType?: string;
  /** Whether this is a telehealth slot */
  isTelehealth?: boolean;
  /** Additional metadata from the scheduling system */
  metadata?: Record<string, unknown>;
}

/**
 * Response from availability query
 */
export interface AvailabilityResponse {
  /** Provider ID (from our system) */
  providerId: string;
  /** Provider name (for display) */
  providerName?: string;
  /** Available slots */
  slots: AppointmentSlot[];
  /** Whether there are more slots available (pagination) */
  hasMore?: boolean;
  /** Cursor for pagination */
  nextCursor?: string;
  /** Timestamp when this data was fetched */
  fetchedAt: string;
  /** Data source */
  source: "live" | "cached" | "mock";
}

/**
 * Request for availability query
 */
export interface AvailabilityRequest {
  /** Tenant ID (for scoping and config lookup) */
  tenantId: string;
  /** Provider ID (our internal ID) */
  providerId: string;
  /** Start of date range (ISO 8601) */
  startDate: string;
  /** End of date range (ISO 8601) */
  endDate: string;
  /** Preferred timezone for results */
  timezone?: string;
  /** Visit type filter (optional) */
  visitType?: string;
  /** Max slots to return */
  limit?: number;
}

/**
 * Batch availability request (multiple providers)
 */
export interface BatchAvailabilityRequest {
  tenantId: string;
  providerIds: string[];
  startDate: string;
  endDate: string;
  timezone?: string;
  limitPerProvider?: number;
}

/**
 * Batch availability response
 */
export interface BatchAvailabilityResponse {
  results: AvailabilityResponse[];
  /** Providers that failed */
  errors: Array<{
    providerId: string;
    error: string;
  }>;
  fetchedAt: string;
}

// =============================================================================
// Adapter Types
// =============================================================================

/**
 * Configuration passed to scheduling adapters
 */
export interface SchedulingAdapterConfig {
  /** Base URL for the scheduling API */
  baseUrl?: string;
  /** Client ID for OAuth */
  clientId?: string;
  /** Auth secret (retrieved from KeyVault at runtime) */
  authSecret?: string;
  /** Auth method */
  authMethod?: string;
  /** Default timezone */
  defaultTimezone: string;
  /** How far ahead to look (days) */
  lookAheadDays: number;
  /** Provider-specific config */
  providerConfig?: Record<string, unknown>;
}

/**
 * Provider scheduling info (from our DB)
 */
export interface ProviderSchedulingInfo {
  /** Our provider ID */
  providerId: string;
  /** Provider display name */
  providerName: string;
  /** Scheduling system resource ID */
  schedulingResourceId: string;
  /** Scheduling system location ID */
  schedulingLocationId?: string;
  /** Additional profile data */
  schedulingProfile?: Record<string, unknown>;
}

/**
 * Scheduling adapter interface
 *
 * All scheduling integrations implement this interface.
 */
export interface SchedulingAdapter {
  /** Adapter name (for logging) */
  readonly name: string;

  /**
   * Get available appointment slots for a provider
   */
  getAvailability(
    provider: ProviderSchedulingInfo,
    request: Omit<AvailabilityRequest, "providerId" | "tenantId">,
    config: SchedulingAdapterConfig
  ): Promise<AppointmentSlot[]>;

  /**
   * Health check - verify connection to scheduling system
   */
  healthCheck?(config: SchedulingAdapterConfig): Promise<boolean>;
}

// =============================================================================
// Error Types
// =============================================================================

export class SchedulingError extends Error {
  constructor(
    message: string,
    public readonly code: SchedulingErrorCode,
    public readonly providerId?: string,
    public readonly cause?: Error
  ) {
    super(message);
    this.name = "SchedulingError";
  }
}

export type SchedulingErrorCode =
  | "PROVIDER_NOT_FOUND"
  | "INTEGRATION_DISABLED"
  | "INTEGRATION_NOT_CONFIGURED"
  | "EXTERNAL_API_ERROR"
  | "AUTH_ERROR"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "INVALID_REQUEST"
  | "UNKNOWN";

