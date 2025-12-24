import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getAcsCallbackUrl, getCallAutomationClient } from "../acs/callAutomation";

type EventGridEventLike = {
  eventType?: unknown;
  type?: unknown;
  data?: unknown;
};

export async function acsIncomingCall(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    // Some clients/middleware can send a JSON string or an unexpected content-type.
    // Fall back to reading raw text and JSON.parse.
    try {
      const raw = await request.text();
      body = raw ? (JSON.parse(raw) as unknown) : null;
    } catch {
      return { status: 400, jsonBody: { error: "Invalid JSON body." } };
    }
  }

  // If the decoded body is itself a JSON string, parse it once more.
  if (typeof body === "string") {
    try {
      body = JSON.parse(body) as unknown;
    } catch {
      return { status: 400, jsonBody: { error: "Invalid JSON body." } };
    }
  }

  // Event Grid delivers an array of events.
  const events: EventGridEventLike[] = Array.isArray(body) ? (body as EventGridEventLike[]) : [body as EventGridEventLike];

  const getEventType = (e: EventGridEventLike): string | null => {
    if (typeof e?.eventType === "string") return e.eventType;
    // CloudEvents schema uses `type` instead of `eventType`
    if (typeof e?.type === "string") return e.type;
    return null;
  };

  const validationEvent = events.find(
    (e) => getEventType(e) === "Microsoft.EventGrid.SubscriptionValidationEvent"
  );

  if (validationEvent) {
    const validationCode = (validationEvent.data as any)?.validationCode;
    if (typeof validationCode !== "string" || !validationCode) {
      context.warn("[acs/incoming-call] SubscriptionValidationEvent missing validationCode");
      return { status: 400, jsonBody: { error: "Missing validationCode." } };
    }

    // Required by Event Grid validation handshake:
    // { "validationResponse": "<validationCode>" }
    return { status: 200, jsonBody: { validationResponse: validationCode } };
  }

  const incomingCallEvent = events.find((e) => {
    const t = getEventType(e) ?? "";
    // Most commonly: "Microsoft.Communication.IncomingCall"
    return /IncomingCall/i.test(t);
  });

  if (!incomingCallEvent) {
    // For non-validation events, just acknowledge receipt.
    return { status: 200, jsonBody: { ok: true } };
  }

  const eventType = getEventType(incomingCallEvent) ?? "unknown";
  const data: any = incomingCallEvent.data as any;
  const incomingCallContext = typeof data?.incomingCallContext === "string" ? data.incomingCallContext : null;
  const correlationId = typeof data?.correlationId === "string" ? data.correlationId : null;
  // NOTE: fromRawId/toRawId contain phone numbers - intentionally NOT extracted or logged (HIPAA)

  context.info(
    `[acs/incoming-call] received eventType=${eventType} hasIncomingCallContext=${Boolean(
      incomingCallContext
    )} correlationId=${correlationId ?? "n/a"}`
  );

  if (!incomingCallContext) {
    // We can't answer without incomingCallContext. Ack to avoid Event Grid retry storms, but log for debugging.
    context.warn("[acs/incoming-call] IncomingCall missing data.incomingCallContext; cannot answer.");
    return { status: 200, jsonBody: { ok: true } };
  }

  try {
    const callAutomationClient = getCallAutomationClient();
    const callbackUrl = getAcsCallbackUrl(request);
    
    // Configure Cognitive Services endpoint for speech recognition
    // IMPORTANT: This must be a Multi-service Azure AI Services resource endpoint
    // Format: https://{your-resource-name}.cognitiveservices.azure.com
    // NOT the regional endpoint like: https://{region}.api.cognitive.microsoft.com
    //
    // Additionally, the ACS resource must have:
    // 1. System-assigned managed identity ENABLED
    // 2. "Cognitive Services User" role assigned on the AI Services resource
    const cognitiveServicesEndpointEnv = process.env.COGNITIVE_SERVICES_ENDPOINT;
    let answerOptions: any = undefined;
    
    let cognitiveServicesEndpoint: string | undefined = undefined;
    
    if (cognitiveServicesEndpointEnv) {
      // Use full endpoint URL if provided
      cognitiveServicesEndpoint = cognitiveServicesEndpointEnv.trim().replace(/\/+$/, "");
      if (!cognitiveServicesEndpoint.startsWith("http")) {
        cognitiveServicesEndpoint = `https://${cognitiveServicesEndpoint}`;
      }
      
      // Validate endpoint format - warn if using regional endpoint instead of resource endpoint
      if (cognitiveServicesEndpoint.includes(".api.cognitive.microsoft.com")) {
        context.warn(
          `[acs/incoming-call] WARNING: You are using a regional endpoint (${cognitiveServicesEndpoint}). ` +
          `ACS Call Automation requires a resource-specific endpoint in format: https://{resource-name}.cognitiveservices.azure.com. ` +
          `Please update COGNITIVE_SERVICES_ENDPOINT to your Azure AI Services resource endpoint.`
        );
      }
      
      context.info(`[acs/incoming-call] using COGNITIVE_SERVICES_ENDPOINT=${cognitiveServicesEndpoint}`);
    } else {
      context.error(
        `[acs/incoming-call] COGNITIVE_SERVICES_ENDPOINT is not set! Speech recognition will fail. ` +
        `Set it to your Azure AI Services multi-service resource endpoint: https://{resource-name}.cognitiveservices.azure.com`
      );
    }
    
    if (cognitiveServicesEndpoint) {
      answerOptions = {
        callIntelligenceOptions: {
          cognitiveServicesEndpoint: cognitiveServicesEndpoint,
        },
      };
      context.info(
        `[acs/incoming-call] answering with Cognitive Services endpoint=${cognitiveServicesEndpoint} callbackUrl=${callbackUrl} hasAnswerOptions=${Boolean(answerOptions)} answerOptions=${JSON.stringify(answerOptions)}`
      );
    } else {
      context.error(
        `[acs/incoming-call] Cannot configure Cognitive Services - speech recognition will not work! callbackUrl=${callbackUrl}`
      );
    }

    const answerResult: any = await callAutomationClient.answerCall(incomingCallContext, callbackUrl, answerOptions);
    const callConnectionId = answerResult?.callConnectionProperties?.callConnectionId ?? "unknown";

    context.info(`[acs/incoming-call] answered callConnectionId=${callConnectionId}`);
  } catch (err: any) {
    context.error(`[acs/incoming-call] failed to answer call: ${err?.message ?? err}`);
    // Returning 500 makes Event Grid retry; that's OK for transient failures.
    return { status: 500, jsonBody: { error: "Failed to answer call." } };
  }

  // Respond fast to Event Grid.
  return { status: 200, jsonBody: { ok: true } };
}

app.http("acsIncomingCall", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "acs/incoming-call",
  handler: acsIncomingCall,
});


