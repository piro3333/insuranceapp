import {
  app,
  HttpRequest,
  HttpResponseInit,
  InvocationContext,
} from "@azure/functions";
import { getDb } from "../lib/db";
import { resolveTenant, resolveTenantById } from "../lib/tenant";
import { resolveRouting, type RoutingInput } from "../lib/resolver";
import {
  logRoutingRequest,
  logRoutingError,
  logSafetyInterrupt,
  maskZip,
  generateRequestId,
} from "../lib/logging";
import { isValidBucket, type SymptomBucket } from "@openscope/taxonomy";

/**
 * Routing Resolution Endpoint
 *
 * POST /routing/resolve
 *
 * Resolves the appropriate care destination(s) for NON-EMERGENT navigation.
 *
 * SAFETY INTERRUPT:
 * If user_marked_emergency OR red_flag is true, routing STOPS.
 * Returns a safety message to seek emergency care.
 * This is NOT triage - it's a good-samaritan off-ramp.
 *
 * Request Body:
 * {
 *   tenant_id?: string,
 *   tenant_slug?: string,
 *   zip: string,
 *   bucket: string,
 *   user_marked_emergency?: boolean,
 *   red_flag?: boolean,
 * }
 *
 * Response (Normal):
 * {
 *   type: "ROUTING_SUCCESS",
 *   routing_performed: true,
 *   destinations: [...],
 *   tenant: {...}
 * }
 *
 * Response (Safety Interrupt):
 * {
 *   type: "SAFETY_INTERRUPT",
 *   routing_performed: false,
 *   message: "...",
 *   instructions: [...],
 *   explanation: { reason: "user_marked_emergency" | "red_flag" | "both" }
 * }
 */

interface ResolveRequestBody {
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

export async function resolve(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const requestId = generateRequestId();
  const startTime = Date.now();

  try {
    // Parse request body
    let body: ResolveRequestBody;
    try {
      body = (await request.json()) as ResolveRequestBody;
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

    // Handle SAFETY_INTERRUPT response
    if (result.type === "SAFETY_INTERRUPT") {
      // Log safety interrupt (safe fields only)
      logSafetyInterrupt(context, {
        requestId,
        tenantId: tenant.tenantId,
        zipPrefix: maskZip(body.zip),
        triggerReason: result.explanation.reason,
        durationMs: Date.now() - startTime,
      });

      return {
        status: 200,
        jsonBody: {
          request_id: requestId,
          type: "SAFETY_INTERRUPT",
          routing_performed: false,
          message: result.message,
          instructions: result.instructions,
          explanation: {
            reason: result.explanation.reason,
          },
          tenant: {
            id: tenant.tenantId,
            name: tenant.tenantName,
          },
        },
      };
    }

    // Handle ROUTING_SUCCESS response
    logRoutingRequest(context, {
      requestId,
      tenantId: tenant.tenantId,
      zipPrefix: maskZip(body.zip),
      bucket: body.bucket,
      destinationCount: result.destinations.length,
      serviceLines: result.destinations.map((d) => d.serviceLine),
      durationMs: Date.now() - startTime,
    });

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
        },
      },
    };
  } catch (err: any) {
    logRoutingError(context, requestId, err?.message ?? String(err));

    return {
      status: 500,
      jsonBody: {
        error: "Internal server error",
        request_id: requestId,
      },
    };
  }
}

app.http("resolve", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "routing/resolve",
  handler: resolve,
});
