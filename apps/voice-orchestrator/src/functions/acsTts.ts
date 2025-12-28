import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";

const DEFAULT_VOICE = "en-US-Ava:DragonHDLatestNeural"; // Ava Dragon HD Latest - natural, high-quality voice

/**
 * Dynamic TTS endpoint for conversational responses.
 * Synthesizes text on-demand and returns WAV audio for ACS playback.
 * 
 * Usage: GET /api/acs/tts.wav?text=Hello%20world
 */
export async function acsTts(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    const text = request.query.get("text");
    if (!text || !text.trim()) {
      return { status: 400, jsonBody: { error: "Missing 'text' query parameter." } };
    }

    const speechKey = process.env.SPEECH_KEY;
    const speechRegion = process.env.SPEECH_REGION;

    if (!speechKey || !speechRegion) {
      throw new Error("Missing SPEECH_KEY/SPEECH_REGION for TTS synthesis.");
    }

    const speechConfig = SpeechSDK.SpeechConfig.fromSubscription(speechKey, speechRegion);
    speechConfig.speechSynthesisVoiceName = DEFAULT_VOICE;
    // RIFF WAV container, PCM 24kHz 16-bit mono (required for Dragon HD voices, compatible with ACS play)
    speechConfig.speechSynthesisOutputFormat = SpeechSDK.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm;

    const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig);
    try {
      const result = await new Promise<SpeechSDK.SpeechSynthesisResult>((resolve, reject) => {
        synthesizer.speakTextAsync(text, resolve, reject);
      });

      if (result.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
        const errorDetails = (result as any)?.errorDetails;
        context.warn(`[acs/tts] synthesis failed reason=${result.reason} hasErrorDetails=${Boolean(errorDetails)}`);
        throw new Error(`TTS synthesis failed: ${errorDetails ?? result.reason}`);
      }

      return {
        status: 200,
        body: result.audioData,
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": "no-store", // Dynamic content, don't cache
        },
      };
    } finally {
      synthesizer.close();
    }
  } catch (err: any) {
    context.error(`[acs/tts] error ${err?.message ?? err}`);
    return { status: 500, jsonBody: { error: "Failed to generate TTS audio." } };
  }
}

app.http("acsTts", {
  methods: ["GET"],
  authLevel: "anonymous",
  route: "acs/tts.wav",
  handler: acsTts,
});

