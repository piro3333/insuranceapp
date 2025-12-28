import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";

const GREETING_TEXT = "Hello and welcome to OpenScope! I'm your virtual benefits assistant. You can ask me anything about your coverage, copays, deductibles, or what services are covered. How can I help you today?";
const GREETING_VOICE = "en-US-Ava:DragonHDLatestNeural"; // Ava Dragon HD Latest - natural, high-quality voice

// Cache synthesized greeting in-memory to avoid re-synthesizing on every call.
let cachedGreetingWav: ArrayBuffer | null = null;

async function synthesizeGreetingWav(context: InvocationContext): Promise<ArrayBuffer> {
  if (cachedGreetingWav) return cachedGreetingWav;

  const speechKey = process.env.SPEECH_KEY;
  const speechRegion = process.env.SPEECH_REGION;

  if (!speechKey || !speechRegion) {
    throw new Error("Missing SPEECH_KEY/SPEECH_REGION for greeting synthesis.");
  }

  const speechConfig = SpeechSDK.SpeechConfig.fromSubscription(speechKey, speechRegion);
  speechConfig.speechSynthesisVoiceName = GREETING_VOICE;
  // RIFF WAV container, PCM 24kHz 16-bit mono (required for Dragon HD voices, compatible with ACS play)
  speechConfig.speechSynthesisOutputFormat = SpeechSDK.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm;

  const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig);
  try {
    const result = await new Promise<SpeechSDK.SpeechSynthesisResult>((resolve, reject) => {
      synthesizer.speakTextAsync(GREETING_TEXT, resolve, reject);
    });

    if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
      const errorDetails = (result as any)?.errorDetails;
      context.warn(`[acs/greeting] synthesis failed reason=${result.reason} hasErrorDetails=${Boolean(errorDetails)}`);
      throw new Error(`Greeting synthesis failed: ${errorDetails ?? result.reason}`);
    }

    cachedGreetingWav = result.audioData;
    return cachedGreetingWav;
  } finally {
    synthesizer.close();
  }
}

export async function acsGreeting(_request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    // Let HEAD requests validate reachability without forcing synthesis/download.
    if (_request.method?.toUpperCase?.() === "HEAD") {
      return {
        status: 200,
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": "public, max-age=86400",
        },
      };
    }

    const wav = await synthesizeGreetingWav(context);
    return {
      status: 200,
      body: wav,
      headers: {
        "Content-Type": "audio/wav",
        // Cache on ACS side is fine; we also have in-memory cache.
        "Cache-Control": "public, max-age=86400",
      },
    };
  } catch (err: any) {
    context.error(`[acs/greeting] error ${err?.message ?? err}`);
    return { status: 500, jsonBody: { error: "Failed to generate greeting audio." } };
  }
}

app.http("acsGreeting", {
  methods: ["GET", "HEAD"],
  authLevel: "anonymous",
  route: "acs/greeting.wav",
  handler: acsGreeting,
});


