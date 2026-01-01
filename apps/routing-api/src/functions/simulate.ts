import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from "@azure/functions";
import { getDb } from "../lib/db";
import { resolveTenant, resolveTenantById } from "../lib/tenant";
import { resolveRouting, type RoutingInput } from "../lib/resolver";
import { maskZip, generateRequestId } from "../lib/logging";
import { isValidBucket, BUCKET_LABELS, type SymptomBucket } from "@openscope/taxonomy";

/**
 * Routing Simulation Endpoint
 *
 * POST /routing/simulate
 *
 * Same as /routing/resolve but returns the full explanation
 * of how routing decisions were made (or why safety interrupt fired).
 *
 * Intended for:
 * - Admin dashboard simulation/testing
 * - Debugging routing configurations
 * - Audit and compliance review
 *
 * Response includes full explanation for both:
 * - SAFETY_INTERRUPT: Why routing was skipped
 * - ROUTING_SUCCESS: Full step-by-step routing explanation
 */

interface SimulateRequestBody {
  tenant_id?: string;
  tenant_slug?: string;
  zip: string;
  bucket: string;
  user_marked_emergency?: boolean;
  red_flag?: boolean;
  context?: {
    condition?: string;
    tags?: string[];
  };
}

export async function simulate(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const requestId = generateRequestId();
  const startTime = Date.now();

  try {
    // Parse request body
    let body: SimulateRequestBody;
    try {
      body = (await request.json()) as SimulateRequestBody;
    } catch {
      return {
        status: 400,
        jsonBody: { error: "Invalid JSON body", request_id: requestId },
      };
    }

    // Validate required fields
    if (!body.zip) {
      return {
        status: 400,
        jsonBody: { error: "Missing required field: zip", request_id: requestId },
      };
    }

    if (!body.bucket) {
      return {
        status: 400,
        jsonBody: { error: "Missing required field: bucket", request_id: requestId },
      };
    }

    if (!isValidBucket(body.bucket)) {
      return {
        status: 400,
        jsonBody: {
          error: `Invalid bucket: ${body.bucket}`,
          request_id: requestId,
        },
      };
    }

    if (!body.tenant_id && !body.tenant_slug) {
      return {
        status: 400,
        jsonBody: {
          error: "Must provide either tenant_id or tenant_slug",
          request_id: requestId,
        },
      };
    }

    // Resolve tenant
    const db = getDb();
    const tenant = body.tenant_id
      ? await resolveTenantById(db, body.tenant_id)
      : await resolveTenant(db, body.tenant_slug!);

    if (!tenant) {
      return {
        status: 404,
        jsonBody: { error: "Tenant not found", request_id: requestId },
      };
    }

    if (!tenant.isActive) {
      return {
        status: 403,
        jsonBody: { error: "Tenant is not active", request_id: requestId },
      };
    }

    // Build routing input
    const routingInput: RoutingInput = {
      tenantId: tenant.tenantId,
      zip: body.zip,
      bucket: body.bucket as SymptomBucket,
      userMarkedEmergency: body.user_marked_emergency,
      redFlag: body.red_flag,
      context: body.context,
    };

    // Resolve routing
    const result = await resolveRouting(db, routingInput);

    // Log simulation request (safe fields only)
    context.info(
      `[routing] simulate request_id=${requestId} tenant_id=${tenant.tenantId} ` +
        `zip_prefix=${maskZip(body.zip)} bucket=${body.bucket} ` +
        `type=${result.type} duration_ms=${Date.now() - startTime}`
    );

    // Handle SAFETY_INTERRUPT response
    if (result.type === "SAFETY_INTERRUPT") {
      return {
        status: 200,
        jsonBody: {
          request_id: requestId,
          type: "SAFETY_INTERRUPT",
          routing_performed: false,
          message: result.message,
          instructions: result.instructions,
          tenant: {
            id: tenant.tenantId,
            name: tenant.tenantName,
            slug: tenant.tenantSlug,
          },
          input: {
            zip: maskZip(body.zip),
            bucket: body.bucket,
            bucket_label: BUCKET_LABELS[body.bucket as SymptomBucket] ?? body.bucket,
            user_marked_emergency: body.user_marked_emergency ?? false,
            red_flag: body.red_flag ?? false,
          },
          explanation: {
            reason: result.explanation.reason,
            description:
              result.explanation.reason === "both"
                ? "User marked emergency AND symptom engine flagged red_flag"
                : result.explanation.reason === "user_marked_emergency"
                  ? "User explicitly marked this as an emergency"
                  : "Symptom engine detected red_flag indicators",
            action_taken: "Routing skipped - safety interrupt displayed",
          },
          timing: {
            duration_ms: Date.now() - startTime,
          },
        },
      };
    }

    // Handle ROUTING_SUCCESS response with full explanation
    return {
      status: 200,
      jsonBody: {
        request_id: requestId,
        type: "ROUTING_SUCCESS",
        routing_performed: true,
        destinations: result.destinations.map((d) => ({
          id: d.id,
          name: d.name,
          service_line: d.serviceLine,
          phone: d.phone,
          address: d.address,
          scheduling_url: d.schedulingUrl,
          sms_template: d.smsTemplate,
          requires_provider_selection: d.requiresProviderSelection,
          match_reason: d.matchReason,
        })),
        tenant: {
          id: tenant.tenantId,
          name: tenant.tenantName,
          slug: tenant.tenantSlug,
        },
        input: {
          zip: maskZip(body.zip),
          bucket: body.bucket,
          bucket_label: BUCKET_LABELS[body.bucket as SymptomBucket] ?? body.bucket,
          user_marked_emergency: body.user_marked_emergency ?? false,
          red_flag: body.red_flag ?? false,
        },
        explanation: {
          steps: result.explanation.steps.map((s) => ({
            step: s.step,
            action: s.action,
            result: s.result,
            matched: s.matched,
          })),
          applied_bucket_rule: result.explanation.appliedBucketRule
            ? {
                id: result.explanation.appliedBucketRule.id,
                bucket: result.explanation.appliedBucketRule.bucket,
                preferred_service_lines:
                  result.explanation.appliedBucketRule.preferredServiceLines,
              }
            : undefined,
          applied_policy: result.explanation.appliedPolicy
            ? {
                id: result.explanation.appliedPolicy.id,
                name: result.explanation.appliedPolicy.name,
                fallback_chain: result.explanation.appliedPolicy.fallbackChain,
              }
            : undefined,
          zip_coverage: {
            zip: result.explanation.zipCoverage.zip,
            available_service_lines:
              result.explanation.zipCoverage.availableServiceLines,
            total_destinations: result.explanation.zipCoverage.totalDestinations,
          },
        },
        timing: {
          duration_ms: Date.now() - startTime,
        },
      },
    };
  } catch (err: any) {
    context.error(
      `[routing] simulate error request_id=${requestId} error=${err?.message ?? String(err)}`
    );

    return {
      status: 500,
      jsonBody: {
        error: "Internal server error",
        request_id: requestId,
      },
    };
  }
}

app.http("simulate", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "routing/simulate",
  handler: simulate,
});
