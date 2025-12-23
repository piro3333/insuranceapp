import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCallAutomationClient } from "../acs/callAutomation";

type EventLike = {
  eventType?: unknown;
  type?: unknown;
  data?: unknown;
};

const GREETING_TEXT = "Hello! Thanks for calling. One moment while we connect you.";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function acsCallback(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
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

  const events: EventLike[] = Array.isArray(body) ? (body as EventLike[]) : [body as EventLike];

  const getEventType = (e: EventLike): string | null => {
    if (typeof e?.eventType === "string") return e.eventType;
    if (typeof e?.type === "string") return e.type;
    return null;
  };

  // Always ack quickly; do work best-effort.
  for (const event of events) {
    const eventType = getEventType(event) ?? "unknown";
    const data: any = event.data as any;
    const callConnectionId = typeof data?.callConnectionId === "string" ? data.callConnectionId : null;
    const serverCallId = typeof data?.serverCallId === "string" ? data.serverCallId : null;
    const correlationId = typeof data?.correlationId === "string" ? data.correlationId : null;
    const operationContext = typeof data?.operationContext === "string" ? data.operationContext : null;

    context.info(
      `[acs/callback] eventType=${eventType} callConnectionId=${callConnectionId ?? "n/a"} serverCallId=${
        serverCallId ?? "n/a"
      } correlationId=${correlationId ?? "n/a"} operationContext=${operationContext ?? "n/a"}`
    );

    if (/PlayCompleted/i.test(eventType)) {
      context.info(
        `[acs/callback] play completed callConnectionId=${callConnectionId ?? "n/a"} operationContext=${
          operationContext ?? "n/a"
        }`
      );
      continue;
    }

    if (/PlayFailed/i.test(eventType)) {
      const resultInfo = data?.resultInformation;
      context.error(
        `[acs/callback] play failed callConnectionId=${callConnectionId ?? "n/a"} operationContext=${
          operationContext ?? "n/a"
        } resultInfo=${resultInfo ? JSON.stringify(resultInfo) : "n/a"}`
      );
      continue;
    }

    // Most commonly: "Microsoft.Communication.CallConnected"
    if (!/CallConnected/i.test(eventType) || !callConnectionId) continue;

    try {
      const callAutomationClient = getCallAutomationClient();
      const callConnection = callAutomationClient.getCallConnection(callConnectionId);
      const callMedia = callConnection.getCallMedia();

      // Built-in ACS TTS requires Cognitive Services config at call setup.
      // Use a file source instead: ACS will fetch a WAV from our public Function endpoint.
      const baseUrl = (process.env.VOICE_ORCHESTRATOR_BASE_URL ?? process.env.CALLBACK_BASE_URL ?? "").replace(/\/+$/, "");
      if (!baseUrl) {
        throw new Error("Missing VOICE_ORCHESTRATOR_BASE_URL (or CALLBACK_BASE_URL) for greeting file URL.");
      }

      const greetingUrl = `${baseUrl}/api/acs/greeting.wav`;
      const playSource: any = {
        kind: "fileSource",
        uri: greetingUrl,
        // Some SDK versions use `url` instead of `uri`; include both for compatibility.
        url: greetingUrl,
      };

      context.info(`[acs/callback] triggering greeting play callConnectionId=${callConnectionId} greetingUrl=${greetingUrl}`);

      // Ensure the request is actually sent before we return from the function.
      // Keep a short timeout so the callback still returns quickly.
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: "greeting" }),
        sleep(1500),
      ]);
    } catch (err: any) {
      context.error(`[acs/callback] failed to trigger greeting callConnectionId=${callConnectionId ?? "n/a"} ${err?.message ?? err}`);
    }
  }

  return { status: 200, jsonBody: { ok: true } };
}

app.http("acsCallback", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "acs/callback",
  handler: acsCallback,
});


