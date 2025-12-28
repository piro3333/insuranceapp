import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import * as SpeechSDK from "microsoft-cognitiveservices-speech-sdk";

type TtsRequest = {
  text?: unknown;
  voice?: unknown;
  format?: unknown;
};

const MAX_TEXT_CHARS = 5000;
const DEFAULT_VOICE = "en-US-Ava:DragonHDLatestNeural"; // Ava Dragon HD Latest - natural, high-quality voice

function pickOutputFormat(format: string): { sdk: SpeechSDK.SpeechSynthesisOutputFormat; contentType: string } {
  if (format === "wav") {
    return {
      // RIFF WAV container, PCM 24kHz 16-bit mono (required for Dragon HD voices)
      sdk: SpeechSDK.SpeechSynthesisOutputFormat.Riff24Khz16BitMonoPcm,
      contentType: "audio/wav",
    };
  }

  return {
    // 24kHz MP3 for Dragon HD voice compatibility
    sdk: SpeechSDK.SpeechSynthesisOutputFormat.Audio24Khz96KBitRateMonoMp3,
    contentType: "audio/mpeg",
  };
}

export async function tts(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  const startedAt = Date.now();
  const requestId = context.invocationId;

  try {
    const speechKey = process.env.SPEECH_KEY;
    const speechRegion = process.env.SPEECH_REGION;

    if (!speechKey || !speechRegion) {
      context.warn(`[tts] missing SPEECH_KEY/SPEECH_REGION requestId=${requestId}`);
      return { status: 500, jsonBody: { error: "Server is not configured for speech." } };
    }

    let body: TtsRequest | null = null;
    try {
      body = (await request.json()) as TtsRequest;
    } catch {
      return { status: 400, jsonBody: { error: "Invalid JSON body." } };
    }

    const text = typeof body?.text === "string" ? body.text : "";
    if (!text.trim()) {
      return { status: 400, jsonBody: { error: "Missing or empty 'text'." } };
    }
    if (text.length > MAX_TEXT_CHARS) {
      return { status: 413, jsonBody: { error: `Text too large. Max ${MAX_TEXT_CHARS} characters.` } };
    }

    const voice = typeof body?.voice === "string" && body.voice.trim() ? body.voice.trim() : DEFAULT_VOICE;
    const formatRaw = typeof body?.format === "string" ? body.format.toLowerCase().trim() : "mp3";
    const format = formatRaw === "wav" ? "wav" : "mp3";

    const { sdk: outputFormat, contentType } = pickOutputFormat(format);

    const speechConfig = SpeechSDK.SpeechConfig.fromSubscription(speechKey, speechRegion);
    speechConfig.speechSynthesisVoiceName = voice;
    speechConfig.speechSynthesisOutputFormat = outputFormat;

    const synthesizer = new SpeechSDK.SpeechSynthesizer(speechConfig);
    let synthesisResult: SpeechSDK.SpeechSynthesisResult;
    try {
      synthesisResult = await new Promise<SpeechSDK.SpeechSynthesisResult>((resolve, reject) => {
        synthesizer.speakTextAsync(text, resolve, reject);
      });
    } finally {
      synthesizer.close();
    }

    if (synthesisResult.reason !== SpeechSDK.ResultReason.SynthesizingAudioCompleted) {
      const errorDetails = (synthesisResult as any)?.errorDetails;
      context.warn(
        `[tts] synthesis failed requestId=${requestId} reason=${synthesisResult.reason} hasErrorDetails=${Boolean(
          errorDetails
        )}`
      );
      return {
        status: 502,
        jsonBody: { error: "Speech synthesis failed.", details: errorDetails ?? null },
      };
    }

    // Do NOT log user text; only request id + timing.
    const durationMs = Date.now() - startedAt;
    context.info(`[tts] ok requestId=${requestId} durationMs=${durationMs} format=${format}`);

    return {
      status: 200,
      body: synthesisResult.audioData,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store",
      },
    };
  } catch (err: any) {
    const durationMs = Date.now() - startedAt;
    context.error(`[tts] error requestId=${requestId} durationMs=${durationMs} ${err?.message ?? err}`);
    return { status: 500, jsonBody: { error: "Unexpected server error." } };
  }
}

app.http("tts", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "tts",
  handler: tts,
});


