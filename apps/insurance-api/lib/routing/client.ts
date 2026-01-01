/**
 * Routing API Client
 *
 * Client for consuming the routing API from the insurance-api frontend.
 * Handles fetching destinations and providers, with fallback to demo data.
 */

import type {
  RoutingRequest,
  RoutingResponse,
  DestinationProvidersResponse,
  ApiProvider,
  UIProviderPreview,
  UIProviderFull,
  AvailabilityResponse,
  AppointmentSlot,
  UIProviderWithAvailability,
} from "./types";

// =============================================================================
// Configuration
// =============================================================================

const ROUTING_API_URL =
  process.env.NEXT_PUBLIC_ROUTING_API_URL ?? "http://localhost:7071";

const ADMIN_API_URL =
  process.env.NEXT_PUBLIC_ADMIN_API_URL ?? "http://localhost:3001";

// =============================================================================
// API Functions
// =============================================================================

/**
 * Resolve routing for a given input
 */
export async function resolveRouting(
  request: RoutingRequest
): Promise<RoutingResponse> {
  const res = await fetch(`${ROUTING_API_URL}/routing/resolve`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error ?? `Routing API error: ${res.status}`);
  }

  return res.json();
}

/**
 * Fetch providers for a destination
 */
export async function fetchProvidersForDestination(
  destinationId: string,
  options?: {
    activeOnly?: boolean;
    acceptingOnly?: boolean;
    limit?: number;
  }
): Promise<DestinationProvidersResponse> {
  const params = new URLSearchParams();
  if (options?.activeOnly !== undefined) {
    params.set("active_only", String(options.activeOnly));
  }
  if (options?.acceptingOnly !== undefined) {
    params.set("accepting_only", String(options.acceptingOnly));
  }
  if (options?.limit !== undefined) {
    params.set("limit", String(options.limit));
  }

  const url = `${ADMIN_API_URL}/api/destinations/${destinationId}/providers?${params}`;
  const res = await fetch(url);

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error ?? `Provider API error: ${res.status}`);
  }

  return res.json();
}

// =============================================================================
// Transform Functions (API → UI)
// =============================================================================

/**
 * Transform API provider to UI preview format (for AskClient)
 */
export function toUIProviderPreview(
  provider: ApiProvider,
  destinationName?: string
): UIProviderPreview {
  // Generate placeholder availability (will be replaced with real data later)
  const today = new Date();
  const availability = [];
  for (let i = 0; i < 5; i++) {
    const date = new Date(today);
    date.setDate(date.getDate() + i);
    const dayName = date.toLocaleDateString("en-US", { weekday: "short" });
    const dateStr = date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    // Randomly assign availability for demo
    const available = Math.random() > 0.3;
    availability.push({
      day: dayName,
      date: dateStr,
      available,
      count: available ? Math.floor(Math.random() * 8) + 1 : undefined,
    });
  }

  const firstAvailable = availability.find((a) => a.available);
  const nextAvailable = firstAvailable
    ? `${firstAvailable.day} • ${firstAvailable.count} appointments`
    : "No availability";

  return {
    name: provider.display_name,
    specialty: provider.specialty ?? destinationName ?? "Provider",
    degree: provider.credentials ?? "",
    rating: 4.5 + Math.random() * 0.5, // Placeholder - real ratings would come from reviews
    reviewCount: Math.floor(Math.random() * 100) + 10, // Placeholder
    distance: `${Math.floor(Math.random() * 10) + 2} mi`, // Placeholder - would calculate from ZIP
    nextAvailable,
    image: provider.photo_url ?? "/drbrody.png", // Default image
    inNetwork: true, // Assumed in-network since coming from partner destinations
    acceptingNew: provider.accepts_new_patients,
    schedulingUrl: provider.scheduling_url,
    availability,
  };
}

/**
 * Transform API provider to full UI format (for ProvidersClient)
 */
export function toUIProviderFull(
  provider: ApiProvider,
  destination?: { name: string; service_line: string; address?: string }
): UIProviderFull {
  // Generate placeholder availability
  const availability: Record<string, number> = {};
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri"];
  days.forEach((day) => {
    if (Math.random() > 0.3) {
      availability[day] = Math.floor(Math.random() * 8) + 1;
    }
  });

  const badges: string[] = [];
  if (provider.accepts_new_patients) {
    badges.push("Accepting new patients");
  }
  badges.push("In-network");

  return {
    id: provider.id,
    name: provider.display_name,
    credentials: provider.credentials ?? "MD",
    type: provider.specialty ?? destination?.service_line ?? "Provider",
    rating: 4.5 + Math.random() * 0.5,
    reviewCount: Math.floor(Math.random() * 100) + 10,
    distance: "5 mi",
    address: destination?.address ?? "Address available after booking",
    insuranceAccepted: ["Partner Network"], // All from partner destinations
    badges,
    expertise: provider.specialty ? [provider.specialty.toLowerCase()] : [],
    acceptingNew: provider.accepts_new_patients,
    photo: provider.photo_url,
    schedulingUrl: provider.scheduling_url,
    availability,
  };
}

// =============================================================================
// Combined Flow
// =============================================================================

/**
 * Get providers for display, given routing result destinations
 *
 * This fetches providers for all destinations that require provider selection
 * and returns them in UI-ready format.
 */
export async function getProvidersForRouting(
  destinations: Array<{
    id: string;
    name: string;
    requires_provider_selection?: boolean;
  }>,
  options?: { limit?: number }
): Promise<UIProviderPreview[]> {
  const providersToShow: UIProviderPreview[] = [];

  // Fetch providers for destinations that require selection
  for (const dest of destinations) {
    if (!dest.requires_provider_selection) continue;

    try {
      const response = await fetchProvidersForDestination(dest.id, {
        activeOnly: true,
        acceptingOnly: true,
        limit: options?.limit ?? 3,
      });

      for (const provider of response.providers) {
        providersToShow.push(toUIProviderPreview(provider, dest.name));
      }
    } catch (err) {
      console.warn(`Failed to fetch providers for destination ${dest.id}:`, err);
    }
  }

  return providersToShow;
}

// =============================================================================
// Availability Functions
// =============================================================================

/**
 * Fetch availability for a provider
 */
export async function fetchProviderAvailability(
  providerId: string,
  options?: {
    startDate?: string;
    endDate?: string;
    timezone?: string;
    limit?: number;
  }
): Promise<AvailabilityResponse> {
  const params = new URLSearchParams();
  if (options?.startDate) params.set("start", options.startDate);
  if (options?.endDate) params.set("end", options.endDate);
  if (options?.timezone) params.set("timezone", options.timezone);
  if (options?.limit) params.set("limit", String(options.limit));

  const url = `${ADMIN_API_URL}/api/providers/${providerId}/availability?${params}`;
  const res = await fetch(url);

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error ?? `Availability API error: ${res.status}`);
  }

  return res.json();
}

/**
 * Fetch availability for multiple providers (batch)
 */
export async function fetchBatchAvailability(
  providerIds: string[],
  options?: {
    startDate?: string;
    endDate?: string;
    timezone?: string;
    limitPerProvider?: number;
  }
): Promise<{
  results: AvailabilityResponse[];
  errors: Array<{ provider_id: string; error: string }>;
}> {
  const res = await fetch(`${ADMIN_API_URL}/api/availability/batch`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      provider_ids: providerIds,
      start: options?.startDate,
      end: options?.endDate,
      timezone: options?.timezone,
      limit_per_provider: options?.limitPerProvider,
    }),
  });

  if (!res.ok) {
    throw new Error(`Batch availability API error: ${res.status}`);
  }

  return res.json();
}

/**
 * Get providers with availability for matched destinations
 * 
 * This is the complete flow for the UI:
 * 1. Fetch providers for destinations that require selection
 * 2. For each provider, fetch availability
 * 3. Return providers with slots attached
 */
export async function getProvidersWithAvailability(
  destinations: Array<{
    id: string;
    name: string;
    requires_provider_selection?: boolean;
  }>,
  options?: {
    providerLimit?: number;
    slotLimit?: number;
    daysAhead?: number;
  }
): Promise<UIProviderWithAvailability[]> {
  const providersToShow: UIProviderWithAvailability[] = [];

  // First, get providers for destinations
  for (const dest of destinations) {
    if (!dest.requires_provider_selection) continue;

    try {
      const response = await fetchProvidersForDestination(dest.id, {
        activeOnly: true,
        acceptingOnly: true,
        limit: options?.providerLimit ?? 3,
      });

      for (const provider of response.providers) {
        const uiProvider = toUIProviderPreview(provider, dest.name);
        providersToShow.push({
          ...uiProvider,
          hasRealAvailability: false,
        });
      }
    } catch (err) {
      console.warn(`Failed to fetch providers for destination ${dest.id}:`, err);
    }
  }

  // If we have providers, try to fetch availability
  if (providersToShow.length > 0) {
    try {
      // TODO: Get provider IDs and fetch batch availability
      // For now, we return with placeholder availability
      // Real implementation would call fetchBatchAvailability here
    } catch (err) {
      console.warn("Failed to fetch availability:", err);
    }
  }

  return providersToShow;
}

