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
import {
  normalizeZipCode,
  findMatchingProviders,
  buildProviderSmsUrl,
  formatMatchesForTts,
  formatMatchesForSms,
  ProviderMatch,
} from "../services/providers";
import { sendProviderMatchSms } from "../services/sms";

type EventLike = {
  eventType?: unknown;
  type?: unknown;
  data?: unknown;
};

// Insurance RAG configuration
const INSURANCE_API_BASE_URL = process.env.INSURANCE_API_BASE_URL ?? "http://localhost:3000";
const DEFAULT_PLAN_ID = process.env.DEFAULT_PLAN_ID ?? "OSI-PPO-2024";

const MAX_CONVERSATION_TURNS = 10; // Allow up to 10 questions per call

// TTS Voices - Dragon HD for memorable moments, Jenny for fast responses
const TTS_VOICE_PREMIUM = "en-US-Ava:DragonHDLatestNeural"; // High-quality for greeting/transitions
const TTS_VOICE_FAST = "en-US-JennyNeural"; // Fast, reliable for dynamic content

// Pre-defined messages using premium voice (Dragon HD)
const GREETING_TEXT = "Hello and welcome to OpenScope! I'm your virtual benefits assistant. You can ask me anything about your coverage, copays, deductibles, or what services are covered. First, what insurance company do you have? For example, Cigna, Blue Cross, or Aetna.";
const ASK_PLAN_TEXT = "Great! Now, there's usually a short plan name on your insurance card. For example, Blue Care PPO or Cigna Open Access Plus. Do you happen to know yours?";
const THINKING_TEXT = "One moment while we look that up for you.";
const GOODBYE_TEXT = "Thank you for calling! If you have more questions, feel free to call back anytime. Goodbye!";
const READY_TEXT = "What would you like to know?";
const ASK_SPECIALTY_TEXT = "Before we wrap up, I'd love to help you find a great doctor nearby. What type of doctor or medical service are you looking for? For example, a primary care doctor, a cardiologist, or physical therapy.";
const ASK_ZIP_TEXT = "Great! And what's your zip code so I can find providers near you?";
const ZIP_RETRY_TEXT = "I didn't quite catch that. Could you please say your 5 digit zip code again? For example, nine five zero three two.";
const FINDING_DOCTORS_TEXT = "Perfect! One moment while we find the best doctors in your area...";
const NO_DOCTORS_TEXT = "I couldn't find providers in your area right now, but you can check our website at openscope.health for more options. Thank you for calling!";
const FINAL_GOODBYE_TEXT = "Thank you for calling OpenScope! Check your text messages for those doctor details. Take care and feel better soon!";

// Onboarding phases
type OnboardingPhase = "ask_company" | "ask_plan" | "ready" | "ask_specialty" | "ask_zip" | "sending_sms";

// Minimal state tracking: turn count and target participant per call connection ID
// Note: This is in-memory and will reset on function restart. Acceptable for MVP.
const callTurnCount = new Map<string, number>();
const callParticipants = new Map<string, any>(); // Store target participant per call
const greetingTriggered = new Set<string>(); // Track if greeting was sent for a call
const callOnboardingPhase = new Map<string, OnboardingPhase>(); // Track onboarding progress
const callInsuranceCompany = new Map<string, string>(); // Store collected insurance company
const callPlanName = new Map<string, string>(); // Store collected plan name
const callZipCode = new Map<string, string>(); // Store collected ZIP code for doctor matching
const callCallerPhone = new Map<string, string>(); // Store caller's phone for SMS
const callZipRetryCount = new Map<string, number>(); // Track ZIP code retry attempts
const callSpecialtyRequest = new Map<string, string>(); // Store requested specialty/service type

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
 * @param company - The insurance company (e.g., "Cigna", "Blue Cross")
 * @param plan - The specific plan name (e.g., "Open Access Plus")
 * @param context - Azure Functions context for logging
 * @returns The RAG answer or a fallback message if the API fails
 */
async function queryInsuranceRAG(
  question: string,
  company: string | null,
  plan: string | null,
  context: InvocationContext
): Promise<string> {
  const apiUrl = `${INSURANCE_API_BASE_URL}/api/query`;
  
  // NOTE: Question text intentionally NOT logged (HIPAA) - only logging metadata
  context.info(`[acs/callback] calling Insurance RAG API company=${company ?? "n/a"} plan=${plan ?? "n/a"} questionLength=${question.length}`);
  
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000); // 15s timeout for RAG
    
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        company: company,
        plan: plan,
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
 * Handles recognized speech: either onboarding (collect insurance info) or RAG Q&A.
 */
async function handleRecognizedSpeech(
  callConnectionId: string,
  recognizedText: string,
  callMedia: any,
  context: InvocationContext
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

    // Get current onboarding phase
    const phase = callOnboardingPhase.get(callConnectionId);

    // Check for goodbye/exit phrases (including responses to "do you have any other questions?")
    // Strip punctuation and extra whitespace for more reliable matching
    const lowerText = recognizedText.toLowerCase().trim().replace(/[.,!?;:]+$/g, '').trim();
    
    // Direct "no" responses to follow-up question (speech recognition often adds punctuation)
    const isNoMoreQuestions = 
      lowerText === "no" ||
      lowerText === "nope" ||
      lowerText === "nah" ||
      lowerText === "no thanks" ||
      lowerText === "no thank you" ||
      lowerText === "i'm good" ||
      lowerText === "im good" ||
      lowerText === "i am good" ||
      lowerText === "all good" ||
      lowerText === "that's it" ||
      lowerText === "thats it" ||
      lowerText === "i'm done" ||
      lowerText === "im done" ||
      lowerText === "i think that's it" ||
      lowerText === "nothing else" ||
      lowerText === "no i don't" ||
      lowerText === "no i do not" ||
      lowerText === "not right now" ||
      lowerText === "that's all" ||
      lowerText === "thats all" ||
      lowerText.startsWith("no ") ||
      lowerText.startsWith("nope ") ||
      lowerText.startsWith("nah ");
    
    // Explicit goodbye phrases
    const isGoodbye = 
      isNoMoreQuestions ||
      lowerText.includes("goodbye") ||
      lowerText.includes("bye") ||
      lowerText.includes("thank you that's all") ||
      lowerText.includes("no more questions") ||
      lowerText.includes("hang up");
    
    // If user says goodbye during ready phase, transition to ask_specialty for doctor matching
    if (isGoodbye && phase === "ready") {
      context.info(`[acs/callback] user finishing Q&A, transitioning to specialty question callConnectionId=${callConnectionId}`);
      
      const playSource: any = {
        kind: "textSource",
        text: ASK_SPECIALTY_TEXT,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Move to ask_specialty phase
      callOnboardingPhase.set(callConnectionId, "ask_specialty");
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
        sleep(2000),
      ]);
      return;
    }
    
    // If user says goodbye in any other phase (or ask_zip), end the call
    if (isGoodbye) {
      const playSource: any = {
        kind: "textSource",
        text: GOODBYE_TEXT,
        voiceName: TTS_VOICE_FAST, // Premium voice for goodbye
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
    
    // Phase 1: Collecting insurance company
    if (phase === "ask_company") {
      // Store what they said as the insurance company
      callInsuranceCompany.set(callConnectionId, recognizedText);
      context.info(`[acs/callback] collected insurance company callConnectionId=${callConnectionId}`);
      
      // Confirm and ask for plan name (use fast voice for reliability)
      const confirmText = `Got it, ${recognizedText}. ${ASK_PLAN_TEXT}`;
      const playSource: any = {
        kind: "textSource",
        text: confirmText,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Move to next phase
      callOnboardingPhase.set(callConnectionId, "ask_plan");
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
        sleep(2000),
      ]);
      return;
    }
    
    // Phase 2: Collecting plan name
    if (phase === "ask_plan") {
      // Store what they said as the plan name
      callPlanName.set(callConnectionId, recognizedText);
      const company = callInsuranceCompany.get(callConnectionId) ?? "your insurance";
      context.info(`[acs/callback] collected plan name callConnectionId=${callConnectionId}`);
      
      // Confirm and let them know we're ready (use fast voice for reliability)
      const confirmText = `Perfect, ${company} ${recognizedText}. ${READY_TEXT}`;
      const playSource: any = {
        kind: "textSource",
        text: confirmText,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Move to ready phase
      callOnboardingPhase.set(callConnectionId, "ready");
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
        sleep(2000),
      ]);
      return;
    }

    // Phase: Collecting specialty/service type for doctor matching
    if (phase === "ask_specialty") {
      // Store what they said as the specialty/service type
      callSpecialtyRequest.set(callConnectionId, recognizedText);
      context.info(`[acs/callback] collected specialty request callConnectionId=${callConnectionId} requestLength=${recognizedText.length}`);
      
      // Confirm what they said and ask for ZIP code
      const confirmText = `Got it, I'll look for ${recognizedText} providers. ${ASK_ZIP_TEXT}`;
      const playSource: any = {
        kind: "textSource",
        text: confirmText,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Move to ask_zip phase
      callOnboardingPhase.set(callConnectionId, "ask_zip");
      callZipRetryCount.set(callConnectionId, 0);
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
        sleep(2000),
      ]);
      return;
    }

    // Phase: Collecting ZIP code for doctor matching
    if (phase === "ask_zip") {
      const zipCode = normalizeZipCode(recognizedText);
      
      if (!zipCode) {
        // Invalid ZIP - ask again (up to 2 retries)
        const retryCount = callZipRetryCount.get(callConnectionId) ?? 0;
        if (retryCount < 2) {
          callZipRetryCount.set(callConnectionId, retryCount + 1);
          context.info(`[acs/callback] invalid zip code, retry ${retryCount + 1} callConnectionId=${callConnectionId}`);
          
          const playSource: any = {
            kind: "textSource",
            text: ZIP_RETRY_TEXT,
            voiceName: TTS_VOICE_FAST,
          };
          
          await Promise.race([
            callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` }),
            sleep(2000),
          ]);
          return;
        } else {
          // Too many retries, end gracefully
          context.info(`[acs/callback] zip code retries exceeded, ending call callConnectionId=${callConnectionId}`);
          
          const playSource: any = {
            kind: "textSource",
            text: "No problem! You can always find doctors at openscope.health. Thank you for calling, have a great day!",
            voiceName: TTS_VOICE_FAST,
          };
          
          callTurnCount.set(callConnectionId, MAX_CONVERSATION_TURNS + 1);
          await Promise.race([
            callMedia.playToAll([playSource], { operationContext: `goodbye-${callConnectionId}` }),
            sleep(2000),
          ]);
          return;
        }
      }
      
      // Valid ZIP - store it and find doctors
      callZipCode.set(callConnectionId, zipCode);
      context.info(`[acs/callback] collected zip code callConnectionId=${callConnectionId} zipLength=${zipCode.length}`);
      
      // Play "finding doctors" message
      const findingSource: any = {
        kind: "textSource",
        text: FINDING_DOCTORS_TEXT,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Fire and forget the finding message
      callMedia.playToAll([findingSource], { operationContext: `thinking-${callConnectionId}` }).catch(() => {});
      
      // Find matching providers
      const insuranceCompany = callInsuranceCompany.get(callConnectionId) ?? null;
      const specialtyRequest = callSpecialtyRequest.get(callConnectionId) ?? null;
      const matches = findMatchingProviders(zipCode, insuranceCompany, specialtyRequest, 3);
      
      context.info(`[acs/callback] found ${matches.length} provider matches callConnectionId=${callConnectionId}`);
      
      if (matches.length === 0) {
        // No matches found
        const playSource: any = {
          kind: "textSource",
          text: NO_DOCTORS_TEXT,
          voiceName: TTS_VOICE_FAST,
        };
        
        callTurnCount.set(callConnectionId, MAX_CONVERSATION_TURNS + 1);
        await Promise.race([
          callMedia.playToAll([playSource], { operationContext: `goodbye-${callConnectionId}` }),
          sleep(2000),
        ]);
        return;
      }
      
      // Get caller phone for SMS
      const callerPhone = callCallerPhone.get(callConnectionId);
      
      // Build TTS message about the matches
      const matchesTtsText = formatMatchesForTts(matches);
      
      // Send SMS with provider details (async, don't wait)
      if (callerPhone) {
        const landingUrl = buildProviderSmsUrl(matches);
        const smsMessage = formatMatchesForSms(matches, landingUrl);
        
        // Fire and forget SMS - don't block the call
        sendProviderMatchSms(callerPhone, smsMessage)
          .then(result => {
            if (result.success) {
              context.info(`[acs/callback] SMS sent successfully callConnectionId=${callConnectionId} messageId=${result.messageId}`);
            } else {
              context.error(`[acs/callback] SMS failed callConnectionId=${callConnectionId} error=${result.errorMessage}`);
            }
          })
          .catch(err => {
            context.error(`[acs/callback] SMS error callConnectionId=${callConnectionId} error=${err?.message ?? err}`);
          });
      } else {
        context.warn(`[acs/callback] no caller phone for SMS callConnectionId=${callConnectionId}`);
      }
      
      // Play the matches TTS (use fast voice for dynamic content)
      const playSource: any = {
        kind: "textSource",
        text: matchesTtsText,
        voiceName: TTS_VOICE_FAST,
      };
      
      // Move to sending_sms phase (which will trigger final goodbye)
      callOnboardingPhase.set(callConnectionId, "sending_sms");
      
      await Promise.race([
        callMedia.playToAll([playSource], { operationContext: `doctor-matches-${callConnectionId}` }),
        sleep(2000),
      ]);
      return;
    }

    // Phase 3 (ready) or no phase: Normal RAG Q&A
    
    // Play "thinking" message with premium voice while we query RAG
    const thinkingSource: any = {
      kind: "textSource",
      text: THINKING_TEXT,
      voiceName: TTS_VOICE_FAST,
    };
    
    context.info(`[acs/callback] playing thinking message callConnectionId=${callConnectionId}`);
    
    // Fire and forget - don't wait for thinking message to complete
    callMedia.playToAll([thinkingSource], { operationContext: `thinking-${callConnectionId}` }).catch(() => {});

    // Get collected insurance info (company and plan separately for better search)
    const company = callInsuranceCompany.get(callConnectionId) ?? null;
    const plan = callPlanName.get(callConnectionId) ?? null;
    
    // Query the Insurance RAG API with company and plan separately
    context.info(`[acs/callback] querying Insurance RAG callConnectionId=${callConnectionId}`);
    const ragAnswer = await queryInsuranceRAG(recognizedText, company, plan, context);
    
    // Add a conversational prompt at the end
    const responseText = ragAnswer.endsWith("?") 
      ? ragAnswer 
      : ragAnswer + " Do you have any other questions about your plan?";

    const playSource: any = {
      kind: "textSource",
      text: responseText,
      voiceName: TTS_VOICE_FAST, // Fast voice for dynamic RAG responses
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
      const playSource: any = { kind: "textSource", text: fallbackText, voiceName: TTS_VOICE_FAST };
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
                
                // Store phone for SMS
                if (targetParticipant.phoneNumber) {
                  callCallerPhone.set(callConnectionId, targetParticipant.phoneNumber);
                }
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
          
          // First turn after greeting - start onboarding to collect insurance info
          callOnboardingPhase.set(callConnectionId, "ask_company");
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
          // Conversation loop complete - transition to doctor matching instead of ending
          const currentPhase = callOnboardingPhase.get(callConnectionId);
          
          // Only transition to ask_specialty if we're in ready phase (haven't done doctor matching yet)
          if (currentPhase === "ready") {
            context.info(`[acs/callback] conversation loop complete, transitioning to specialty question callConnectionId=${callConnectionId} totalTurns=${turnCount}`);
            
            try {
              const playSource: any = { kind: "textSource", text: ASK_SPECIALTY_TEXT, voiceName: TTS_VOICE_FAST };
              
              const callAutomationClient = getCallAutomationClient();
              const callConnection = callAutomationClient.getCallConnection(callConnectionId);
              const callMedia = callConnection.getCallMedia();
              
              // Move to ask_specialty phase and reset turn count to allow more turns
              callOnboardingPhase.set(callConnectionId, "ask_specialty");
              callTurnCount.set(callConnectionId, 1); // Reset turn count for doctor matching phase
              
              await callMedia.playToAll([playSource], { operationContext: `tts-response-${callConnectionId}` });
            } catch (closeErr: any) {
              context.error(`[acs/callback] failed to transition to specialty question callConnectionId=${callConnectionId} ${closeErr?.message ?? closeErr}`);
              // Clean up on failure
              callTurnCount.delete(callConnectionId);
              callParticipants.delete(callConnectionId);
            }
          } else {
            // Already done doctor matching or in another phase - end the call
            context.info(`[acs/callback] conversation complete, ending call callConnectionId=${callConnectionId}`);
            
            try {
              const closingText = "Thank you for calling OpenScope. Have a great day!";
              const playSource: any = { kind: "textSource", text: closingText, voiceName: TTS_VOICE_FAST };
              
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
      }
      // Handle doctor matches announcement completion - play final goodbye
      else if (operationContext?.startsWith("doctor-matches-") && callConnectionId) {
        context.info(`[acs/callback] doctor matches announced, playing final goodbye callConnectionId=${callConnectionId}`);
        
        try {
          const playSource: any = { 
            kind: "textSource", 
            text: FINAL_GOODBYE_TEXT, 
            voiceName: TTS_VOICE_FAST 
          };
          
          const callAutomationClient = getCallAutomationClient();
          const callConnection = callAutomationClient.getCallConnection(callConnectionId);
          const callMedia = callConnection.getCallMedia();
          await callMedia.playToAll([playSource], { operationContext: `goodbye-${callConnectionId}` });
        } catch (err: any) {
          context.error(`[acs/callback] failed to play final goodbye callConnectionId=${callConnectionId} ${err?.message ?? err}`);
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
          await handleRecognizedSpeech(callConnectionId, recognizedText, callMedia, context);
        } catch (err: any) {
          context.error(`[acs/callback] failed to handle recognized speech callConnectionId=${callConnectionId} ${err?.message ?? err}`);
        }
      } else {
        // NOTE: Recognition result may contain partial speech - intentionally NOT logged (HIPAA)
        context.warn(
          `[acs/callback] recognition completed but no text recognized callConnectionId=${callConnectionId}`
        );
        
        // Prompt the user to try again instead of ending
        try {
          const promptText = "I'm sorry, I didn't catch that. Could you please repeat your question?";
          const playSource: any = { kind: "textSource", text: promptText, voiceName: TTS_VOICE_FAST };
          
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
        try {
          const promptText = "I'm still here if you have any questions about your insurance coverage. Just ask whenever you're ready.";
          const playSource: any = { kind: "textSource", text: promptText, voiceName: TTS_VOICE_FAST };
          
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
            
            // Store phone for SMS
            if (targetParticipant.phoneNumber) {
              callCallerPhone.set(callConnectionId, targetParticipant.phoneNumber);
            }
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
        callOnboardingPhase.delete(callConnectionId);
        callInsuranceCompany.delete(callConnectionId);
        callPlanName.delete(callConnectionId);
        callZipCode.delete(callConnectionId);
        callCallerPhone.delete(callConnectionId);
        callZipRetryCount.delete(callConnectionId);
        callSpecialtyRequest.delete(callConnectionId);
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
            
            // Also store the phone number for SMS (if it's a phone participant)
            if (targetParticipant.phoneNumber) {
              callCallerPhone.set(callConnectionId, targetParticipant.phoneNumber);
              context.info(`[acs/callback] stored caller phone for SMS callConnectionId=${callConnectionId}`);
            }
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

      // Use premium voice for greeting (memorable first impression)
      const playSource: any = {
        kind: "textSource",
        text: GREETING_TEXT,
        voiceName: TTS_VOICE_FAST,
      };

      context.info(`[acs/callback] triggering greeting play callConnectionId=${callConnectionId}`);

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


