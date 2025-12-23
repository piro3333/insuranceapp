import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";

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

  // For non-validation events, just acknowledge receipt.
  return { status: 200, jsonBody: { ok: true } };
}

app.http("acsIncomingCall", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "acs/incoming-call",
  handler: acsIncomingCall,
});


