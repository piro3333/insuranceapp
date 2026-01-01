/**
 * Scheduling Service Integration for Admin Dashboard
 *
 * Wires up the scheduling service with database dependencies.
 */

import { getDb, providers, tenantSchedulingConfigs } from "@/lib/db";
import { eq, and, inArray } from "drizzle-orm";
import {
  createSchedulingService,
  type SchedulingServiceDeps,
  type TenantConfigResult,
  type ProviderSchedulingInfo,
} from "@openscope/scheduling";

/**
 * Create scheduling service dependencies using Drizzle
 */
function createSchedulingDeps(): SchedulingServiceDeps {
  return {
    async getTenantConfig(tenantId: string): Promise<TenantConfigResult | null> {
      const db = getDb();
      const [config] = await db
        .select()
        .from(tenantSchedulingConfigs)
        .where(eq(tenantSchedulingConfigs.tenantId, tenantId))
        .limit(1);

      if (!config) return null;

      return {
        isEnabled: config.isEnabled,
        provider: config.provider,
        baseUrl: config.baseUrl ?? undefined,
        authMethod: config.authMethod ?? undefined,
        authSecretRef: config.authSecretRef ?? undefined,
        clientId: config.clientId ?? undefined,
        defaultTimezone: config.defaultTimezone ?? "America/New_York",
        lookAheadDays: parseInt(config.lookAheadDays ?? "14", 10),
        config: config.config ?? undefined,
      };
    },

    async getProviderSchedulingInfo(
      tenantId: string,
      providerId: string
    ): Promise<ProviderSchedulingInfo | null> {
      const db = getDb();
      const [provider] = await db
        .select()
        .from(providers)
        .where(
          and(
            eq(providers.id, providerId),
            eq(providers.tenantId, tenantId) // Tenant scoping!
          )
        )
        .limit(1);

      if (!provider || !provider.schedulingResourceId) {
        return null;
      }

      return {
        providerId: provider.id,
        providerName: provider.displayName,
        schedulingResourceId: provider.schedulingResourceId,
        schedulingLocationId: provider.schedulingLocationId ?? undefined,
        schedulingProfile: provider.schedulingProfile ?? undefined,
      };
    },

    async getProvidersSchedulingInfo(
      tenantId: string,
      providerIds: string[]
    ): Promise<ProviderSchedulingInfo[]> {
      const db = getDb();
      const result = await db
        .select()
        .from(providers)
        .where(
          and(
            inArray(providers.id, providerIds),
            eq(providers.tenantId, tenantId) // Tenant scoping!
          )
        );

      return result
        .filter((p) => p.schedulingResourceId)
        .map((p) => ({
          providerId: p.id,
          providerName: p.displayName,
          schedulingResourceId: p.schedulingResourceId!,
          schedulingLocationId: p.schedulingLocationId ?? undefined,
          schedulingProfile: p.schedulingProfile ?? undefined,
        }));
    },

    async getSecret(secretRef: string): Promise<string | null> {
      // TODO: Implement KeyVault integration
      // For now, check environment variables
      return process.env[secretRef] ?? null;
    },
  };
}

/**
 * Singleton scheduling service
 */
let schedulingService: ReturnType<typeof createSchedulingService> | null = null;

export function getSchedulingService() {
  if (!schedulingService) {
    schedulingService = createSchedulingService(createSchedulingDeps());
  }
  return schedulingService;
}

