/**
 * Routing API Integration
 *
 * This module provides the bridge between the routing API and the
 * insurance-api frontend UI components.
 */

// Types
export type {
  RoutingResponse,
  SafetyInterruptResponse,
  RoutingSuccessResponse,
  RoutingDestination,
  DestinationProvidersResponse,
  ApiProvider,
  UIProviderPreview,
  UIProviderFull,
  UIProviderWithAvailability,
  RoutingRequest,
  SymptomBucket,
  AppointmentSlot,
  AvailabilityResponse,
  BookingMode,
} from "./types";

export { SPECIALTY_TO_BUCKET } from "./types";

// Client functions
export {
  resolveRouting,
  fetchProvidersForDestination,
  toUIProviderPreview,
  toUIProviderFull,
  getProvidersForRouting,
  fetchProviderAvailability,
  fetchBatchAvailability,
  getProvidersWithAvailability,
} from "./client";

// Demo data (for when routing API is not available)
export { DEMO_PROVIDERS, DEMO_PROVIDERS_PREVIEW, getDemoProviders, getDemoProvidersFull } from "./demo";

// React hooks
export { useProviders, useProvidersFetch } from "./useProviders";

