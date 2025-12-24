/**
 * ACS Callback Handler - Insurance RAG Voice Assistant
 * 
 * This handler manages the complete call flow for inbound ACS calls,
 * connecting callers to the insurance RAG system for voice Q&A:
 * 
 * 1. CallConnected Event
 *    → Play greeting audio file (welcomes caller to insurance assistant)
 * 
 * 2. PlayCompleted Event (greeting)
 *    → Start speech recognition (turn 1)
 * 
 * 3. RecognizeCompleted Event
 *    → Extract recognized text (user's insurance question)
 *    → Call Insurance RAG API with the question
 *    → Synthesize and play the RAG answer via TTS
 * 
 * 4. PlayCompleted Event (TTS response)
 *    → If turn count < MAX_CONVERSATION_TURNS:
 *       → Start speech recognition (next turn)
 *       → Repeat from step 3
 *    → Else:
 *       → Play closing message and end call
 * 
 * Environment Variables:
 * - INSURANCE_API_BASE_URL: Base URL for the insurance RAG API (e.g., http://localhost:3000)
 * - DEFAULT_PLAN_ID: Default insurance plan ID for queries (e.g., "PLAN001")
 * 
 * State Management:
 * - Uses in-memory Map to track turn count per callConnectionId
 * - State is ephemeral (resets on function restart) - acceptable for MVP
 * 
 * Error Handling:
 * - RAG API failures: Provide graceful fallback response
 * - RecognizeFailed: Log error and clean up state
 * - PlayFailed: Log error and continue
 * - Missing text: Prompt user to repeat
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getCallAutomationClient } from "../acs/callAutomation";
import { 
  extractDerivedSignal, 
  persistDerivedSignal, 
  STORE_DERIVED_SIGNALS 
} from "../privacy/guard";

type EventLike = {
  eventType?: unknown;
  type?: unknown;
  data?: unknown;
};

// Insurance RAG configuration
const INSURANCE_API_BASE_URL = process.env.INSURANCE_API_BASE_URL ?? "http://localhost:3000";
const DEFAULT_PLAN_ID = process.env.DEFAULT_PLAN_ID ?? "OSI-PPO-2024";

const MAX_CONVERSATION_TURNS = 10; // Allow up to 10 questions per call

// Minimal state tracking: turn count and target participant per call connection ID
// Note: This is in-memory and will reset on function restart. Acceptable for MVP.
const callTurnCount = new Map<string, number>();
const callParticipants = new Map<string, any>(); // Store target participant per call
const greetingTriggered = new Set<string>(); // Track if greeting was sent for a call

// Privacy-compliant state for derived signal extraction
// These are in-memory only and cleared on call disconnect
const sessionStartTimes = new Map<string, Date>(); // Track when each call started
const conversationBuffers = new Map<string, string[]>(); // Collect transcripts for classification (never persisted)

/**
 * Normalizes an ACS identifier from various formats (SDK, Event Grid, etc.)
 * into a clean CommunicationIdentifier object for use with SDK methods.
 */
function normalizeIdentifier(identifier: any): any {
  if (!identifier) return undefined;

  // 1. If it's already a clean PhoneNumberIdentifier
  if (typeof identifier.phoneNumber === "string") {
    return { phoneNumber: identifier.phoneNumber };
  }

  // 2. If it's a PhoneNumberIdentifier from an event (nested value)
  if (identifier.phoneNumber && typeof identifier.phoneNumber.value === "string") {
    return { phoneNumber: identifier.phoneNumber.value };
  }

  // 3. Handle kind/rawId style from ACS event data
  if (identifier.kind === "phoneNumber") {
    const phone = identifier.phoneNumber?.value ?? identifier.phoneNumber ?? identifier.rawId;
    if (typeof phone === "string") {
      // Clean up rawId prefix "4:" if it's there
      const cleanPhone = phone.startsWith("4:") ? phone.substring(2) : phone;
      return { phoneNumber: cleanPhone };
    }
  }

  // 4. Handle communicationUser identifiers
  const userId =
    identifier.communicationUser?.id ??
    identifier.communicationUserId ??
    identifier.id;
  if (userId && typeof userId === "string") {
    return { communicationUser: { communicationUserId: userId } };
  }

  // 5. Fallback to rawId
  if (identifier.rawId && typeof identifier.rawId === "string") {
    if (identifier.rawId.startsWith("4:")) {
      return { phoneNumber: identifier.rawId.substring(2) };
    }
    return { communicationUser: { communicationUserId: identifier.rawId } };
  }

  // Return as-is if no normalization matched
  return identifier;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * RAG API response structure
 */
interface RAGResponse {
  answer: string;
  passages?: Array<{ file?: string; content?: string }>;
  error?: string;
}

/**
 * Calls the Insurance RAG API to get an answer for the user's question.
 * 
 * @param question - The user's spoken question about their insurance
 * @param planId - The insurance plan ID to query against
 * @param context - Azure Functions context for logging
 * @returns The RAG answer or a fallback message if the API fails
 */
async function queryInsuranceRAG(
  question: string,
  planId: string,
  context: InvocationContext
): Promise<string> {
  const apiUrl = `${INSURANCE_API_BASE_URL}/api/query`;
  
  // NOTE: Question text intentionally NOT logged (HIPAA) - only logging metadata
  context.info(`[acs/callback] calling Insurance RAG API planId=${planId} questionLength=${question.length}`);
  
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000); // 15s timeout for RAG
    
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: planId,
        question: question,
      }),
      signal: controller.signal,
    });
    
    clearTimeout(timeout);
    
    if (!response.ok) {
      const errorText = await response.text().catch(() => "Unknown error");
      context.error(`[acs/callback] RAG API returned error status=${response.status} body=${errorText.substring(0, 200)}`);
      return "I'm sorry, I had trouble looking that up. Could you try rephrasing your question?";
    }
    
    const data = (await response.json()) as RAGResponse;
    
    if (data.error) {
      context.error(`[acs/callback] RAG API returned error in response error=${data.error}`);
      return "I'm sorry, I couldn't find information about that. Could you try asking in a different way?";
    }
    
    if (!data.answer || !data.answer.trim()) {
      context.warn(`[acs/callback] RAG API returned empty answer`);
      return "I found some information but couldn't summarize it clearly. Could you be more specific about what you'd like to know?";
    }
    
    context.info(`[acs/callback] RAG API returned answer length=${data.answer.length} passageCount=${data.passages?.length ?? 0}`);
    
    // Clean up the answer for TTS (remove markdown, bullet points become natural speech)
    let answer = data.answer
      // Remove markdown headers
      .replace(/#{1,6}\s+/g, "")
      // Convert bullet points to spoken transitions
      .replace(/^[-*•]\s+/gm, "")
      .replace(/\n[-*•]\s+/g, ". Also, ")
      // Remove bold/italic markdown
      .replace(/\*{1,2}([^*]+)\*{1,2}/g, "$1")
      // Clean up multiple newlines
      .replace(/\n{2,}/g, ". ")
      .replace(/\n/g, " ")
      // Clean up multiple spaces
      .replace(/\s{2,}/g, " ")
      .trim();
    
    // Truncate very long answers for TTS (aim for ~30 seconds of speech max)
    if (answer.length > 800) {
      // Find a good break point
      const truncated = answer.substring(0, 750);
      const lastPeriod = truncated.lastIndexOf(".");
      if (lastPeriod > 500) {
        answer = truncated.substring(0, lastPeriod + 1) + " Would you like me to continue, or do you have another question?";
      } else {
        answer = truncated + "... Would you like me to continue, or do you have another question?";
      }
    }
    
    return answer;
  } catch (err: any) {
    if (err.name === "AbortError") {
      context.error(`[acs/callback] RAG API call timed out`);
      return "I'm taking a bit longer than expected to look that up. Could you try asking again?";
    }
    
    context.error(`[acs/callback] RAG API call failed error=${err?.message ?? err}`);
    return "I'm having trouble connecting to my information system right now. Please try again in a moment.";
  }
}

/**
 * Gets the base URL for the orchestrator, preferring environment variables
 * but falling back to the current request's host.
 */
function getBaseUrl(request: HttpRequest): string {
  const host = request.headers.get("host");
  const protocol = host?.includes("localhost") ? "http" : "https";
  const detectedBaseUrl = host ? `${protocol}://${host}` : "";
  
  return (process.env.VOICE_ORCHESTRATOR_BASE_URL ?? process.env.CALLBACK_BASE_URL ?? detectedBaseUrl ?? "").replace(/\/+$/, "");
}

/**
 * Starts speech recognition on the call.
 * 
 * Call flow:
 * 1. CallConnected → Play greeting
 * 2. PlayCompleted (greeting) → StartRecognizing
 * 3. RecognizeCompleted → Play TTS response
 * 4. PlayCompleted (response) → StartRecognizing (repeat up to MAX_CONVERSATION_TURNS)
 */
async function startSpeechRecognition(
  callConnectionId: string,
  callMedia: any,
  context: InvocationContext,
  turnNumber: number,
  targetParticipant: any
): Promise<void> {
  try {
    context.info(`[acs/callback] starting speech recognition callConnectionId=${callConnectionId} turnNumber=${turnNumber}`);

    // Check if startRecognizing method exists
    if (typeof callMedia.startRecognizing !== "function") {
      context.error(`[acs/callback] startRecognizing method not found on callMedia callConnectionId=${callConnectionId}`);
      throw new Error("startRecognizing method not available on callMedia");
    }

    // Configure speech recognition options for ACS Call Automation SDK 1.5.0
    // Signature: startRecognizing(targetParticipant, options)
    // 
    // IMPORTANT: For speech recognition to work, you must have:
    // 1. Answered the call with callIntelligenceOptions.cognitiveServicesEndpoint set
    // 2. The cognitiveServicesEndpoint must be a Multi-service Azure AI Services resource
    // 3. ACS managed identity must have "Cognitive Services User" role on that resource
    const recognizeOptions: any = {
      // Use CallMediaRecognizeSpeechOptions for speech-to-text
      kind: "callMediaRecognizeSpeechOptions",
      // Speech settings
      speechLanguage: "en-US",
      // Timeout settings
      initialSilenceTimeoutInSeconds: 15, // Wait up to 15s for user to start speaking
      endSilenceTimeoutInSeconds: 3, // Wait 3s of silence to determine end of speech
      // Operation tracking
      operationContext: `recognize-turn-${turnNumber}`,
      // Don't interrupt if user is still speaking
      interruptPrompt: false,
    };

    // NOTE: Participant contains phone number - intentionally NOT logged (HIPAA)
    context.info(`[acs/callback] calling startRecognizing callConnectionId=${callConnectionId} hasParticipant=${Boolean(targetParticipant)}`);

    // Start recognition - using the 2-argument signature required by SDK 1.5.0
    const recognitionPromise = callMedia.startRecognizing(targetParticipant, recognizeOptions);
    
    if (!recognitionPromise) {
      context.warn(`[acs/callback] startRecognizing returned undefined/null callConnectionId=${callConnectionId}`);
    } else if (typeof recognitionPromise.then === "function") {
      // Await it to ensure the request is sent to ACS
      await recognitionPromise;
      context.info(`[acs/callback] recognition started (promise resolved) callConnectionId=${callConnectionId} turnNumber=${turnNumber}`);
    } else {
      // Not a promise, assume it's fire-and-forget
      context.info(`[acs/callback] recognition started (fire-and-forget) callConnectionId=${callConnectionId} turnNumber=${turnNumber}`);
    }
  } catch (err: any) {
    context.error(`[acs/callback] failed to start recognition callConnectionId=${callConnectionId} turnNumber=${turnNumber} error=${err?.message ?? err} stack=${err?.stack?.substring(0, 500) ?? "n/a"}`);
    // Don't re-throw - log and continue so the callback can return quickly
  }
}

/**
 * Handles recognized speech: queries Insurance RAG and plays the answer via TTS.
 */
async function handleRecognizedSpeech(
  callConnectionId: string,
  recognizedText: string,
  callMedia: any,
  context: InvocationContext,
  baseUrl: string
): Promise<void> {
  try {
    // NOTE: Recognized text intentionally NOT logged (HIPAA) - could contain PHI
    context.info(`[acs/callback] recognized speech callConnectionId=${callConnectionId} textLength=${recognizedText.length}`);
    
    // Collect transcript in memory for derived signal classification
    // This is NEVER persisted - only used for intent/urgency classification
    const buffer = conversationBuffers.get(callConnectionId);
    if (buffer) {
      buffer.push(recognizedText);
    }

    // Check for goodbye/exit phrases
    const lowerText = recognizedText.toLowerCase();
    if (
      lowerText.includes("goodbye") ||
      lowerText.includes("bye") ||
      lowerText.includes("thank you that's all") ||
      lowerText.includes("that's all") ||
      lowerText.includes("no more questions") ||
      lowerText.includes("hang up")
    ) {
      const goodbyeText = "Thank you for calling! If you have more questions, feel free to call back anytime. Goodbye!";
      const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(goodbyeText)}`;
      
      const playSource: any = {
        kind: "fileSource",
        uri: ttsUrl,
        url: ttsUrl,
      };
      
      context.info(`[acs/callback] user said goodbye, playing farewell callConnectionId=${callConnectionId}`);
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `goodbye-${callConnectionId}` }),
        sleep(2000),
      ]);
      
      // Mark this call as done so we don't continue the loop
      callTurnCount.set(callConnectionId, MAX_CONVERSATION_TURNS + 1);
      return;
    }

    // Query the Insurance RAG API
    context.info(`[acs/callback] querying Insurance RAG callConnectionId=${callConnectionId}`);
    const ragAnswer = await queryInsuranceRAG(recognizedText, DEFAULT_PLAN_ID, context);
    
    // Add a conversational prompt at the end
    const responseText = ragAnswer.endsWith("?") 
      ? ragAnswer 
      : ragAnswer + " Do you have any other questions about your plan?";
    
    const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(responseText)}`;

    const playSource: any = {
      kind: "fileSource",
      uri: ttsUrl,
      url: ttsUrl,
    };

    context.info(`[acs/callback] playing RAG answer via TTS callConnectionId=${callConnectionId} answerLength=${responseText.length}`);

    // Play the TTS response
    await Promise.race([
      callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
      sleep(2000), // Timeout to ensure callback returns quickly
    ]);
  } catch (err: any) {
    context.error(`[acs/callback] failed to handle recognized speech callConnectionId=${callConnectionId} ${err?.message ?? err}`);
    
    // Try to play a fallback message
    try {
      const fallbackText = "I'm sorry, I had trouble processing that. Could you please try again?";
      const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(fallbackText)}`;
      const playSource: any = { kind: "fileSource", uri: ttsUrl, url: ttsUrl };
      await callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` });
    } catch (fallbackErr: any) {
      context.error(`[acs/callback] failed to play fallback message callConnectionId=${callConnectionId} ${fallbackErr?.message ?? fallbackErr}`);
    }
  }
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

    // Handle PlayCompleted events
    if (/PlayCompleted/i.test(eventType)) {
      context.info(
        `[acs/callback] play completed callConnectionId=${callConnectionId ?? "n/a"} operationContext=${
          operationContext ?? "n/a"
        }`
      );

      // After greeting completes, start the first speech recognition
      if (operationContext === "greeting" && callConnectionId) {
        const turnCount = callTurnCount.get(callConnectionId) ?? 0;
        let targetParticipant = callParticipants.get(callConnectionId);
        
        // If we still don't have participant, try to get it from call connection now
        if (!targetParticipant) {
          try {
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callProperties: any = await callConnection.getCallConnectionProperties();
            const sourceParticipant = callProperties?.sourceCallerIdNumber ?? callProperties?.source;
            if (sourceParticipant) {
              targetParticipant = normalizeIdentifier(sourceParticipant);
              if (targetParticipant) {
                callParticipants.set(callConnectionId, targetParticipant);
                // NOTE: Participant contains phone number - intentionally NOT logged (HIPAA)
                context.info(`[acs/callback] got participant from call properties callConnectionId=${callConnectionId}`);
              }
            }
          } catch (propError: any) {
            context.warn(`[acs/callback] could not get participant from call properties callConnectionId=${callConnectionId} error=${propError?.message ?? propError}`);
          }
        }
        
        if (turnCount === 0) {
          if (!targetParticipant) {
            context.error(`[acs/callback] no target participant available for callConnectionId=${callConnectionId}, cannot start recognition`);
            continue;
          }
          
          // First turn after greeting
          callTurnCount.set(callConnectionId, 1);
          try {
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callMedia = callConnection.getCallMedia();
            await startSpeechRecognition(callConnectionId, callMedia, context, 1, targetParticipant);
          } catch (err: any) {
            context.error(`[acs/callback] failed to start recognition after greeting callConnectionId=${callConnectionId} ${err?.message ?? err}`);
          }
        }
      }
      // After TTS response completes, continue the conversation loop
      else if (operationContext?.startsWith("tts-response-") && callConnectionId) {
        const turnCount = callTurnCount.get(callConnectionId) ?? 0;
        const targetParticipant = callParticipants.get(callConnectionId);
        
        if (turnCount < MAX_CONVERSATION_TURNS) {
          if (!targetParticipant) {
            context.error(`[acs/callback] no target participant stored for callConnectionId=${callConnectionId}`);
            callTurnCount.delete(callConnectionId);
            continue;
          }
          
          // Continue to next turn
          const nextTurn = turnCount + 1;
          callTurnCount.set(callConnectionId, nextTurn);
          try {
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callMedia = callConnection.getCallMedia();
            await startSpeechRecognition(callConnectionId, callMedia, context, nextTurn, targetParticipant);
          } catch (err: any) {
            context.error(`[acs/callback] failed to start recognition after TTS response callConnectionId=${callConnectionId} ${err?.message ?? err}`);
          }
        } else {
          // Conversation loop complete - play closing message if we haven't said goodbye yet
          context.info(`[acs/callback] conversation loop complete callConnectionId=${callConnectionId} totalTurns=${turnCount}`);
          
          try {
            const baseUrl = getBaseUrl(request);
            const closingText = "I hope I was able to help! Thank you for calling OpenScope. Have a great day!";
            const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(closingText)}`;
            const playSource: any = { kind: "fileSource", uri: ttsUrl, url: ttsUrl };
            
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callMedia = callConnection.getCallMedia();
            await callMedia.playToAll([playSource], { operationContext: `closing-${callConnectionId}` });
          } catch (closeErr: any) {
            context.error(`[acs/callback] failed to play closing message callConnectionId=${callConnectionId} ${closeErr?.message ?? closeErr}`);
          }
          
          // Clean up state
          callTurnCount.delete(callConnectionId);
          callParticipants.delete(callConnectionId);
        }
      }
      // Handle goodbye/closing message completion
      else if ((operationContext?.startsWith("goodbye-") || operationContext?.startsWith("closing-")) && callConnectionId) {
        context.info(`[acs/callback] farewell played, cleaning up callConnectionId=${callConnectionId}`);
        callTurnCount.delete(callConnectionId);
        callParticipants.delete(callConnectionId);
        greetingTriggered.delete(callConnectionId);
        
        // Optionally hang up the call after farewell
        try {
          const callAutomationClient = getCallAutomationClient();
          const callConnection = callAutomationClient.getCallConnection(callConnectionId);
          await callConnection.hangUp(true); // forEveryone = true
          context.info(`[acs/callback] call hung up after farewell callConnectionId=${callConnectionId}`);
        } catch (hangupErr: any) {
          context.warn(`[acs/callback] could not hang up call (may already be disconnected) callConnectionId=${callConnectionId} ${hangupErr?.message ?? hangupErr}`);
        }
      }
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

    // Handle speech recognition completed events
    if (/RecognizeCompleted/i.test(eventType) && callConnectionId) {
      // Extract recognized text from event data
      // ACS SDK 1.5.0 returns the text in different possible locations:
      // - data.speechResult.speech (most common for speech recognition)
      // - data.speech (direct field)
      // - data.speechResult.text or data.recognitionResult.text (legacy)
      const recognizedText =
        data?.speechResult?.speech ??
        data?.speech ??
        data?.speechResult?.text ??
        data?.recognitionResult?.speech ??
        data?.recognitionResult?.text ??
        data?.text ??
        "";
      const recognitionResult = data?.speechResult ?? data?.recognitionResult ?? data;

      context.info(
        `[acs/callback] recognition completed callConnectionId=${callConnectionId} hasText=${Boolean(
          recognizedText && recognizedText.trim()
        )} operationContext=${operationContext ?? "n/a"}`
      );

      if (recognizedText && recognizedText.trim()) {
        // Get base URL for TTS endpoint
        const baseUrl = getBaseUrl(request);
        if (!baseUrl) {
          context.error(`[acs/callback] missing base URL for TTS response callConnectionId=${callConnectionId}`);
          continue;
        }

        try {
          const callAutomationClient = getCallAutomationClient();
          const callConnection = callAutomationClient.getCallConnection(callConnectionId);
          const callMedia = callConnection.getCallMedia();
          await handleRecognizedSpeech(callConnectionId, recognizedText, callMedia, context, baseUrl);
        } catch (err: any) {
          context.error(`[acs/callback] failed to handle recognized speech callConnectionId=${callConnectionId} ${err?.message ?? err}`);
        }
      } else {
        // NOTE: Recognition result may contain partial speech - intentionally NOT logged (HIPAA)
        context.warn(
          `[acs/callback] recognition completed but no text recognized callConnectionId=${callConnectionId}`
        );
        
        // Prompt the user to try again instead of ending
        const baseUrl = getBaseUrl(request);
        if (baseUrl) {
          try {
            const promptText = "I'm sorry, I didn't catch that. Could you please repeat your question?";
            const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(promptText)}`;
            const playSource: any = { kind: "fileSource", uri: ttsUrl, url: ttsUrl };
            
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callMedia = callConnection.getCallMedia();
            await callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` });
          } catch (promptErr: any) {
            context.error(`[acs/callback] failed to play retry prompt callConnectionId=${callConnectionId} ${promptErr?.message ?? promptErr}`);
            // If we can't prompt, clean up and end
            callTurnCount.delete(callConnectionId);
            callParticipants.delete(callConnectionId);
          }
        } else {
          // No base URL, can't prompt - end the call
          callTurnCount.delete(callConnectionId);
          callParticipants.delete(callConnectionId);
        }
      }
      continue;
    }

    // Handle speech recognition failed events
    if (/RecognizeFailed/i.test(eventType) && callConnectionId) {
      const resultInfo = data?.resultInformation;
      const subCode = resultInfo?.subCode ?? resultInfo?.code;
      context.error(
        `[acs/callback] recognition failed callConnectionId=${callConnectionId ?? "n/a"} operationContext=${
          operationContext ?? "n/a"
        } subCode=${subCode} resultInfo=${resultInfo ? JSON.stringify(resultInfo) : "n/a"}`
      );
      
      // Check if this is a timeout (user didn't speak) vs actual error
      // SubCode 8510 = InitialSilenceTimeout, 8532 = PlaySourceTextNotValid
      const isTimeout = subCode === 8510 || subCode === "8510";
      
      if (isTimeout) {
        // User was silent - prompt them
        const baseUrl = getBaseUrl(request);
        if (baseUrl) {
          try {
            const promptText = "I'm still here if you have any questions about your insurance coverage. Just ask whenever you're ready.";
            const ttsUrl = `${baseUrl}/api/acs/tts.wav?text=${encodeURIComponent(promptText)}`;
            const playSource: any = { kind: "fileSource", uri: ttsUrl, url: ttsUrl };
            
            const callAutomationClient = getCallAutomationClient();
            const callConnection = callAutomationClient.getCallConnection(callConnectionId);
            const callMedia = callConnection.getCallMedia();
            await callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` });
            context.info(`[acs/callback] played silence prompt callConnectionId=${callConnectionId}`);
            continue;
          } catch (promptErr: any) {
            context.error(`[acs/callback] failed to play silence prompt callConnectionId=${callConnectionId} ${promptErr?.message ?? promptErr}`);
          }
        }
      }
      
      // For other failures or if prompt failed, clean up
      callTurnCount.delete(callConnectionId);
      callParticipants.delete(callConnectionId);
      continue;
    }

    // Handle ParticipantsUpdated event - extract participant info
    if (/ParticipantsUpdated/i.test(eventType) && callConnectionId) {
      // Try to get participant from participants list
      const participants = data?.participants;
      if (Array.isArray(participants) && participants.length > 0) {
        // Find the caller (usually the first participant that's not us)
        const caller = participants.find((p: any) => p?.isMuted === false || p?.identifier) || participants[0];
        if (caller?.identifier) {
          const targetParticipant = normalizeIdentifier(caller.identifier);
          if (targetParticipant && !callParticipants.has(callConnectionId)) {
            callParticipants.set(callConnectionId, targetParticipant);
            // NOTE: Participant contains phone number - intentionally NOT logged (HIPAA)
            context.info(`[acs/callback] stored target participant from ParticipantsUpdated callConnectionId=${callConnectionId}`);
          }
        }
      }
    }

    // Most commonly: "Microsoft.Communication.CallConnected"
    if (!/CallConnected/i.test(eventType) || !callConnectionId) {
      // If the call is disconnected, extract derived signal and clean up state
      if (/CallDisconnected/i.test(eventType) && callConnectionId) {
        context.info(`[acs/callback] call disconnected callConnectionId=${callConnectionId}`);
        
        // Extract and persist derived signal BEFORE cleanup (if enabled)
        if (STORE_DERIVED_SIGNALS) {
          try {
            const startTime = sessionStartTimes.get(callConnectionId) ?? new Date();
            const endTime = new Date();
            const transcripts = conversationBuffers.get(callConnectionId) ?? [];
            const turnCount = callTurnCount.get(callConnectionId) ?? 0;
            
            const signal = extractDerivedSignal(
              callConnectionId,
              transcripts,
              startTime,
              endTime,
              "user_hangup", // Default outcome for disconnect
              turnCount
            );
            
            if (signal) {
              await persistDerivedSignal(signal);
              context.info(`[acs/callback] derived signal persisted session_id=${signal.session_id}`);
            }
          } catch (signalErr: any) {
            context.error(`[acs/callback] failed to extract/persist derived signal callConnectionId=${callConnectionId} ${signalErr?.message ?? signalErr}`);
          }
        }
        
        // Clean up ALL state (transcripts are discarded here - never persisted)
        callTurnCount.delete(callConnectionId);
        callParticipants.delete(callConnectionId);
        greetingTriggered.delete(callConnectionId);
        sessionStartTimes.delete(callConnectionId);
        conversationBuffers.delete(callConnectionId); // Raw transcripts gone forever
      }
      continue;
    }

    // Ensure we only trigger the greeting once per call connection
    if (greetingTriggered.has(callConnectionId)) {
      context.info(`[acs/callback] greeting already triggered for callConnectionId=${callConnectionId}, skipping`);
      continue;
    }
    greetingTriggered.add(callConnectionId);
    
    // Initialize session tracking for privacy-compliant derived signals
    sessionStartTimes.set(callConnectionId, new Date());
    conversationBuffers.set(callConnectionId, []);

    // Try to get participant from call connection properties if not already stored
    if (!callParticipants.has(callConnectionId)) {
      try {
        const callAutomationClient = getCallAutomationClient();
        const callConnection = callAutomationClient.getCallConnection(callConnectionId);
        const callProperties: any = await callConnection.getCallConnectionProperties();
        
        // Get participant from call properties
        const sourceParticipant = callProperties?.sourceCallerIdNumber ?? callProperties?.source;
        if (sourceParticipant) {
          const targetParticipant = normalizeIdentifier(sourceParticipant);
          if (targetParticipant) {
            callParticipants.set(callConnectionId, targetParticipant);
            // NOTE: Participant contains phone number - intentionally NOT logged (HIPAA)
            context.info(`[acs/callback] stored target participant from call properties callConnectionId=${callConnectionId}`);
          }
        }
      } catch (propError: any) {
        context.warn(`[acs/callback] could not get participant from call properties callConnectionId=${callConnectionId} error=${propError?.message ?? propError}`);
      }
    }

    try {
      // Small delay to ensure the media path is ready after connection
      await sleep(500);

      const callAutomationClient = getCallAutomationClient();
      const callConnection = callAutomationClient.getCallConnection(callConnectionId);
      const callMedia = callConnection.getCallMedia();

      // Determine base URL: prefer env var, fall back to current request host
      const baseUrl = getBaseUrl(request);
      
      if (!baseUrl) {
        throw new Error("Could not determine base URL for greeting file.");
      }

      const greetingUrl = `${baseUrl}/api/acs/greeting.wav`;
      const playSource: any = {
        kind: "fileSource",
        uri: greetingUrl,
        url: greetingUrl,
      };

      context.info(`[acs/callback] triggering greeting play callConnectionId=${callConnectionId} greetingUrl=${greetingUrl}`);

      // Use await directly to ensure the play command is sent to ACS
      await callMedia.playToAll([playSource], { operationContext: "greeting" });
    } catch (err: any) {
      context.error(`[acs/callback] failed to trigger greeting callConnectionId=${callConnectionId ?? "n/a"} ${err?.message ?? err}`);
      // If it failed, allow retry on next event
      greetingTriggered.delete(callConnectionId);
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


