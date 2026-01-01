/**
 * @openscope/scheduling
 *
 * Scheduling integration service for OpenScope.
 * Provides read-only access to partner scheduling systems.
 */

// Types
export type {
  AppointmentSlot,
  AvailabilityRequest,
  AvailabilityResponse,
  BatchAvailabilityRequest,
  BatchAvailabilityResponse,
  SchedulingAdapter,
  SchedulingAdapterConfig,
  ProviderSchedulingInfo,
  SchedulingErrorCode,
} from "./types";

export { SchedulingError } from "./types";

// Service
export {
  SchedulingService,
  createSchedulingService,
  type SchedulingServiceDeps,
  type TenantConfigResult,
} from "./service";

// Adapters
export { getAdapter, hasAdapter, listAdapterTypes, mockSchedulingAdapter } from "./adapters";

