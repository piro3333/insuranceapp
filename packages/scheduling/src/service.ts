/**
 * Scheduling Service
 *
 * Main entry point for scheduling integration.
 * Handles tenant config lookup, adapter selection, and availability queries.
 *
 * This is a READ-ONLY service - no booking functionality.
 *
 * SECURITY:
 * - Tenant-scoped: provider must belong to the requesting tenant
 * - No secrets logged
 * - Slot data not logged (only counts)
 */

import type {
  AvailabilityRequest,
  AvailabilityResponse,
  BatchAvailabilityRequest,
  BatchAvailabilityResponse,
  SchedulingAdapterConfig,
  ProviderSchedulingInfo,
} from "./types";
import { SchedulingError } from "./types";
import { getAdapter } from "./adapters";
import { mockSchedulingAdapter } from "./adapters/mock";

// =============================================================================
// Service Interface
// =============================================================================

export interface SchedulingServiceDeps {
  /**
   * Get tenant scheduling configuration
   */
  getTenantConfig(tenantId: string): Promise<TenantConfigResult | null>;

  /**
   * Get provider scheduling info
   * Must verify provider belongs to tenant
   */
  getProviderSchedulingInfo(
    tenantId: string,
    providerId: string
  ): Promise<ProviderSchedulingInfo | null>;

  /**
   * Get multiple providers' scheduling info
   */
  getProvidersSchedulingInfo(
    tenantId: string,
    providerIds: string[]
  ): Promise<ProviderSchedulingInfo[]>;

  /**
   * Get auth secret from KeyVault (by reference name)
   */
  getSecret?(secretRef: string): Promise<string | null>;
}

export interface TenantConfigResult {
  isEnabled: boolean;
  provider: string;
  baseUrl?: string;
  authMethod?: string;
  authSecretRef?: string;
  clientId?: string;
  defaultTimezone: string;
  lookAheadDays: number;
  config?: Record<string, unknown>;
}

// =============================================================================
// Scheduling Service
// =============================================================================

export class SchedulingService {
  constructor(private readonly deps: SchedulingServiceDeps) {}

  /**
   * Get available appointment slots for a provider
   */
  async getAvailability(
    request: AvailabilityRequest
  ): Promise<AvailabilityResponse> {
    const { tenantId, providerId } = request;

    // Get tenant config
    const tenantConfig = await this.deps.getTenantConfig(tenantId);

    if (!tenantConfig?.isEnabled) {
      throw new SchedulingError(
        "Scheduling integration is not enabled for this tenant",
        "INTEGRATION_DISABLED"
      );
    }

    // Get provider info (also verifies tenant ownership)
    const providerInfo = await this.deps.getProviderSchedulingInfo(
      tenantId,
      providerId
    );

    if (!providerInfo) {
      throw new SchedulingError(
        "Provider not found or not configured for scheduling",
        "PROVIDER_NOT_FOUND",
        providerId
      );
    }

    // Get adapter
    const adapter = getAdapter(tenantConfig.provider);

    if (!adapter) {
      // Fall back to mock adapter in development
      if (process.env.NODE_ENV === "development") {
        console.warn(
          `[scheduling] No adapter for provider type "${tenantConfig.provider}", using mock`
        );
        return this.getAvailabilityWithAdapter(
          mockSchedulingAdapter,
          providerInfo,
          request,
          tenantConfig
        );
      }

      throw new SchedulingError(
        `No adapter available for scheduling provider: ${tenantConfig.provider}`,
        "INTEGRATION_NOT_CONFIGURED"
      );
    }

    return this.getAvailabilityWithAdapter(
      adapter,
      providerInfo,
      request,
      tenantConfig
    );
  }

  /**
   * Get availability for multiple providers (batch)
   */
  async getBatchAvailability(
    request: BatchAvailabilityRequest
  ): Promise<BatchAvailabilityResponse> {
    const { tenantId, providerIds, startDate, endDate, timezone, limitPerProvider } =
      request;

    const results: AvailabilityResponse[] = [];
    const errors: Array<{ providerId: string; error: string }> = [];

    // Process in parallel with error handling per provider
    const promises = providerIds.map(async (providerId) => {
      try {
        const result = await this.getAvailability({
          tenantId,
          providerId,
          startDate,
          endDate,
          timezone,
          limit: limitPerProvider,
        });
        return { success: true, result } as const;
      } catch (err: any) {
        return {
          success: false,
          providerId,
          error: err.message ?? "Unknown error",
        } as const;
      }
    });

    const settled = await Promise.all(promises);

    for (const item of settled) {
      if (item.success) {
        results.push(item.result);
      } else {
        errors.push({ providerId: item.providerId, error: item.error });
      }
    }

    return {
      results,
      errors,
      fetchedAt: new Date().toISOString(),
    };
  }

  /**
   * Internal: Get availability using a specific adapter
   */
  private async getAvailabilityWithAdapter(
    adapter: { name: string; getAvailability: any },
    providerInfo: ProviderSchedulingInfo,
    request: AvailabilityRequest,
    tenantConfig: TenantConfigResult
  ): Promise<AvailabilityResponse> {
    // Build adapter config
    const adapterConfig: SchedulingAdapterConfig = {
      baseUrl: tenantConfig.baseUrl,
      clientId: tenantConfig.clientId,
      authMethod: tenantConfig.authMethod,
      defaultTimezone: tenantConfig.defaultTimezone,
      lookAheadDays: tenantConfig.lookAheadDays,
      providerConfig: tenantConfig.config,
    };

    // Get auth secret if needed
    if (tenantConfig.authSecretRef && this.deps.getSecret) {
      adapterConfig.authSecret = await this.deps.getSecret(
        tenantConfig.authSecretRef
      ) ?? undefined;
    }

    try {
      const slots = await adapter.getAvailability(
        providerInfo,
        {
          startDate: request.startDate,
          endDate: request.endDate,
          timezone: request.timezone,
          limit: request.limit,
        },
        adapterConfig
      );

      // Log only counts, not slot data
      console.log(
        `[scheduling] provider_id=${request.providerId} adapter=${adapter.name} slots_count=${slots.length}`
      );

      return {
        providerId: request.providerId,
        providerName: providerInfo.providerName,
        slots,
        fetchedAt: new Date().toISOString(),
        source: adapter.name === "mock" ? "mock" : "live",
      };
    } catch (err: any) {
      console.error(
        `[scheduling] error provider_id=${request.providerId} adapter=${adapter.name} error=${err.message}`
      );

      throw new SchedulingError(
        `Failed to fetch availability: ${err.message}`,
        "EXTERNAL_API_ERROR",
        request.providerId,
        err
      );
    }
  }
}

/**
 * Create scheduling service with dependencies
 */
export function createSchedulingService(
  deps: SchedulingServiceDeps
): SchedulingService {
  return new SchedulingService(deps);
}

