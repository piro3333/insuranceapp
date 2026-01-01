/**
 * Scheduling Adapter Registry
 *
 * Maps provider types to their adapter implementations.
 */

import type { SchedulingAdapter } from "../types";
import { mockSchedulingAdapter } from "./mock";

// =============================================================================
// Adapter Registry
// =============================================================================

const adapterRegistry: Record<string, SchedulingAdapter> = {
  mock: mockSchedulingAdapter,
  // TODO: Implement real adapters
  // epic: epicSchedulingAdapter,
  // cerner: cernerSchedulingAdapter,
  // athena: athenaSchedulingAdapter,
  // zocdoc: zocdocSchedulingAdapter,
};

/**
 * Get adapter for a provider type
 */
export function getAdapter(providerType: string): SchedulingAdapter | null {
  return adapterRegistry[providerType.toLowerCase()] ?? null;
}

/**
 * Check if an adapter exists for a provider type
 */
export function hasAdapter(providerType: string): boolean {
  return providerType.toLowerCase() in adapterRegistry;
}

/**
 * List all available adapter types
 */
export function listAdapterTypes(): string[] {
  return Object.keys(adapterRegistry);
}

// Re-export adapters
export { mockSchedulingAdapter } from "./mock";

