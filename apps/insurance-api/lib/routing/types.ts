/**
 * Routing API Types
 *
 * Shared types for consuming the routing API from the insurance-api frontend.
 * These types bridge the routing API responses to the UI components.
 */

// =============================================================================
// Routing API Response Types
// =============================================================================

/**
 * Routing API response - discriminated union
 */
export type RoutingResponse = SafetyInterruptResponse | RoutingSuccessResponse;

/**
 * Safety interrupt - routing was NOT performed
 */
export interface SafetyInterruptResponse {
  request_id: string;
  type: "SAFETY_INTERRUPT";
  routing_performed: false;
  message: string;
  instructions: string[];
  explanation: {
    reason: "user_marked_emergency" | "red_flag" | "both";
  };
  tenant: {
    id: string;
    name: string;
  };
}

/**
 * Successful routing response
 */
export interface RoutingSuccessResponse {
  request_id: string;
  type: "ROUTING_SUCCESS";
  routing_performed: true;
  destinations: RoutingDestination[];
  tenant: {
    id: string;
    name: string;
  };
}

/**
 * Destination from routing API
 */
export interface RoutingDestination {
  id: string;
  name: string;
  service_line: string;
  phone?: string;
  address?: string;
  scheduling_url?: string;
  sms_template?: string;
  requires_provider_selection?: boolean;
  match_reason: string;
}

// =============================================================================
// Provider API Types (from /destinations/:id/providers)
// =============================================================================

/**
 * Response from GET /destinations/:id/providers
 */
export interface DestinationProvidersResponse {
  destination: {
    id: string;
    name: string;
    service_line: string;
    requires_provider_selection: boolean;
    phone?: string;
    scheduling_url?: string;
  };
  providers: ApiProvider[];
  message?: string;
}

/**
 * Provider from the routing API
 */
export interface ApiProvider {
  id: string;
  display_name: string;
  credentials?: string;
  specialty?: string;
  is_active: boolean;
  accepts_new_patients: boolean;
  scheduling_url?: string;
  photo_url?: string;
}

// =============================================================================
// UI Display Types (what the existing UI components expect)
// =============================================================================

/**
 * Provider format expected by AskClient.tsx
 */
export interface UIProviderPreview {
  name: string;
  specialty: string;
  degree: string;
  rating: number;
  reviewCount: number;
  distance: string;
  nextAvailable: string;
  image: string;
  inNetwork: boolean;
  acceptingNew: boolean;
  schedulingUrl?: string;
  availability: Array<{
    day: string;
    date: string;
    available: boolean;
    count?: number;
  }>;
}

/**
 * Provider format expected by ProvidersClient.tsx (full listing)
 */
export interface UIProviderFull {
  id: string;
  name: string;
  credentials: string;
  type: string;
  rating: number;
  reviewCount: number;
  distance: string;
  address: string;
  insuranceAccepted: string[];
  badges: string[];
  expertise: string[];
  acceptingNew: boolean;
  photo?: string;
  schedulingUrl?: string;
  availability: {
    [day: string]: number;
  };
}

// =============================================================================
// Routing Request Types
// =============================================================================

/**
 * Request to routing API
 */
export interface RoutingRequest {
  tenant_id?: string;
  tenant_slug?: string;
  zip: string;
  bucket: string;
  user_marked_emergency?: boolean;
  red_flag?: boolean;
}

/**
 * Symptom bucket keys (from taxonomy)
 */
export type SymptomBucket =
  | "respiratory"
  | "gastrointestinal"
  | "cardiac"
  | "neurological"
  | "musculoskeletal"
  | "dermatological"
  | "genitourinary"
  | "mental_health"
  | "eye_ear_nose_throat"
  | "endocrine"
  | "hematologic"
  | "infectious"
  | "general_wellness";

/**
 * Map specialty/type strings to bucket
 */
// =============================================================================
// Availability Types
// =============================================================================

/**
 * A single appointment slot from the scheduling API
 */
export interface AppointmentSlot {
  slot_id?: string;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  timezone: string;
  booking_url?: string;
  location_name?: string;
  visit_type?: string;
  is_telehealth?: boolean;
}

/**
 * Response from availability API
 */
export interface AvailabilityResponse {
  provider_id: string;
  provider_name?: string;
  slots: AppointmentSlot[];
  source: "live" | "cached" | "mock" | "none";
  message?: string;
  fetched_at: string;
  // Booking handoff info
  booking_mode?: "online" | "phone" | "none";
  booking_url?: string;
  booking_phone?: string;
  booking_phone_display?: string;
  booking_source?: "provider" | "destination" | "adapter" | "none";
}

/**
 * Booking mode types
 */
export type BookingMode = "online" | "phone" | "none";

/**
 * Provider with availability info (for UI display)
 */
export interface UIProviderWithAvailability extends UIProviderPreview {
  slots?: AppointmentSlot[];
  hasRealAvailability?: boolean;
  /** Booking CTA info */
  booking?: {
    mode: BookingMode;
    url?: string;
    phone?: string;
    phoneDisplay?: string;
  };
}

export const SPECIALTY_TO_BUCKET: Record<string, SymptomBucket> = {
  dermatologist: "dermatological",
  dermatology: "dermatological",
  "skin doctor": "dermatological",
  cardiologist: "cardiac",
  cardiology: "cardiac",
  "heart doctor": "cardiac",
  neurologist: "neurological",
  neurology: "neurological",
  gastroenterologist: "gastrointestinal",
  gastroenterology: "gastrointestinal",
  "gi doctor": "gastrointestinal",
  pulmonologist: "respiratory",
  pulmonology: "respiratory",
  "lung doctor": "respiratory",
  orthopedist: "musculoskeletal",
  orthopedic: "musculoskeletal",
  urologist: "genitourinary",
  urology: "genitourinary",
  psychiatrist: "mental_health",
  psychiatry: "mental_health",
  psychologist: "mental_health",
  "mental health": "mental_health",
  ent: "eye_ear_nose_throat",
  ophthalmologist: "eye_ear_nose_throat",
  optometrist: "eye_ear_nose_throat",
  endocrinologist: "endocrine",
  endocrinology: "endocrine",
  hematologist: "hematologic",
  "infectious disease": "infectious",
  "primary care": "general_wellness",
  pcp: "general_wellness",
  "general practitioner": "general_wellness",
  "family medicine": "general_wellness",
  "internal medicine": "general_wellness",
};

