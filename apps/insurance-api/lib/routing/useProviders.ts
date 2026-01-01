"use client";

/**
 * React Hook for Provider Data
 *
 * Fetches providers from the routing API with automatic fallback to demo data.
 * This hook handles the full flow:
 * 1. Call routing API to get destinations
 * 2. For destinations requiring provider selection, fetch providers
 * 3. Transform to UI format
 * 4. Fallback to demo data if API unavailable
 */

import { useState, useEffect, useCallback } from "react";
import type {
  RoutingRequest,
  RoutingResponse,
  UIProviderPreview,
  SymptomBucket,
} from "./types";
import {
  resolveRouting,
  getProvidersForRouting,
} from "./client";
import { getDemoProviders } from "./demo";
import { SPECIALTY_TO_BUCKET } from "./types";

interface UseProvidersOptions {
  /** Tenant slug for routing */
  tenantSlug?: string;
  /** User's ZIP code */
  zip?: string;
  /** Specialty or symptom category being searched */
  specialty?: string;
  /** Whether user has indicated emergency */
  isEmergency?: boolean;
  /** Whether to use demo data only (no API calls) */
  demoOnly?: boolean;
  /** Max providers to return */
  limit?: number;
}

interface UseProvidersResult {
  /** Providers ready for UI display */
  providers: UIProviderPreview[];
  /** Loading state */
  loading: boolean;
  /** Error message if any */
  error: string | null;
  /** Whether we're showing demo data */
  isDemo: boolean;
  /** Safety interrupt info (if triggered) */
  safetyInterrupt: {
    triggered: boolean;
    message?: string;
    instructions?: string[];
    reason?: string;
  } | null;
  /** Refetch providers */
  refetch: () => void;
}

/**
 * Hook to fetch providers from routing API
 *
 * @example
 * ```tsx
 * const { providers, loading, isDemo, safetyInterrupt } = useProviders({
 *   tenantSlug: "acme",
 *   zip: "10001",
 *   specialty: "dermatologist",
 * });
 *
 * if (safetyInterrupt?.triggered) {
 *   return <EmergencyMessage message={safetyInterrupt.message} />;
 * }
 *
 * return <ProviderList providers={providers} />;
 * ```
 */
export function useProviders(options: UseProvidersOptions): UseProvidersResult {
  const [providers, setProviders] = useState<UIProviderPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  const [safetyInterrupt, setSafetyInterrupt] = useState<UseProvidersResult["safetyInterrupt"]>(null);

  const fetchProviders = useCallback(async () => {
    const { tenantSlug, zip, specialty, isEmergency, demoOnly, limit = 3 } = options;

    // If demo mode or missing required fields, use demo data
    if (demoOnly || !tenantSlug || !zip) {
      setProviders(getDemoProviders(specialty, limit));
      setIsDemo(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setSafetyInterrupt(null);

    try {
      // Determine bucket from specialty
      const bucket: SymptomBucket = specialty
        ? SPECIALTY_TO_BUCKET[specialty.toLowerCase()] ?? "general_wellness"
        : "general_wellness";

      // Build routing request
      const request: RoutingRequest = {
        tenant_slug: tenantSlug,
        zip,
        bucket,
        user_marked_emergency: isEmergency,
        red_flag: false, // Would come from symptom engine
      };

      // Call routing API
      const routingResponse = await resolveRouting(request);

      // Handle safety interrupt
      if (routingResponse.type === "SAFETY_INTERRUPT") {
        setSafetyInterrupt({
          triggered: true,
          message: routingResponse.message,
          instructions: routingResponse.instructions,
          reason: routingResponse.explanation.reason,
        });
        setProviders([]);
        setIsDemo(false);
        setLoading(false);
        return;
      }

      // Get providers from destinations that require selection
      const fetchedProviders = await getProvidersForRouting(
        routingResponse.destinations,
        { limit }
      );

      if (fetchedProviders.length > 0) {
        setProviders(fetchedProviders);
        setIsDemo(false);
      } else {
        // Fallback to demo if no providers found
        setProviders(getDemoProviders(specialty, limit));
        setIsDemo(true);
      }
    } catch (err: any) {
      console.warn("Failed to fetch from routing API, using demo data:", err);
      setError(err.message);
      setProviders(getDemoProviders(specialty, limit));
      setIsDemo(true);
    } finally {
      setLoading(false);
    }
  }, [options.tenantSlug, options.zip, options.specialty, options.isEmergency, options.demoOnly, options.limit]);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  return {
    providers,
    loading,
    error,
    isDemo,
    safetyInterrupt,
    refetch: fetchProviders,
  };
}

/**
 * Hook for one-time provider fetch (without auto-refetch)
 */
export function useProvidersFetch() {
  const [loading, setLoading] = useState(false);

  const fetch = useCallback(
    async (
      options: UseProvidersOptions
    ): Promise<{
      providers: UIProviderPreview[];
      isDemo: boolean;
      safetyInterrupt: UseProvidersResult["safetyInterrupt"];
    }> => {
      const { tenantSlug, zip, specialty, isEmergency, demoOnly, limit = 3 } = options;

      if (demoOnly || !tenantSlug || !zip) {
        return {
          providers: getDemoProviders(specialty, limit),
          isDemo: true,
          safetyInterrupt: null,
        };
      }

      setLoading(true);

      try {
        const bucket: SymptomBucket = specialty
          ? SPECIALTY_TO_BUCKET[specialty.toLowerCase()] ?? "general_wellness"
          : "general_wellness";

        const request: RoutingRequest = {
          tenant_slug: tenantSlug,
          zip,
          bucket,
          user_marked_emergency: isEmergency,
        };

        const routingResponse = await resolveRouting(request);

        if (routingResponse.type === "SAFETY_INTERRUPT") {
          return {
            providers: [],
            isDemo: false,
            safetyInterrupt: {
              triggered: true,
              message: routingResponse.message,
              instructions: routingResponse.instructions,
              reason: routingResponse.explanation.reason,
            },
          };
        }

        const fetchedProviders = await getProvidersForRouting(
          routingResponse.destinations,
          { limit }
        );

        if (fetchedProviders.length > 0) {
          return { providers: fetchedProviders, isDemo: false, safetyInterrupt: null };
        }

        return {
          providers: getDemoProviders(specialty, limit),
          isDemo: true,
          safetyInterrupt: null,
        };
      } catch {
        return {
          providers: getDemoProviders(specialty, limit),
          isDemo: true,
          safetyInterrupt: null,
        };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { fetch, loading };
}

