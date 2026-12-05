import { readConfig } from "./services/ai/config.js";
import type { VoiceLanguage } from "./voice-navigation.js";

const sttModel = "microsoft/mai-transcribe-2.5";
const browserSttModel = "openai/whisper-large-v3-turbo";
const ttsModel = "microsoft/mai-voice-2.1-flash";
const voice = {
  tr: "tr-TR-Elif:MAI-Voice-2.1-Flash",
  en: "en-US-Harper:MAI-Voice-2.1-Flash",
} as const;

export class VoiceProviderError extends Error {
  constructor(message: string) { super(message); this.name = "VoiceProviderError"; }
}

async function callAudio(path: string, body: unknown): Promise<Response> {
  const { apiKey, baseURL } = readConfig();
  let response: Response;
  try {
    response = await fetch(`${baseURL.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(25_000),
    });
  } catch { throw new VoiceProviderError("Voice service is unavailable."); }
  if (!response.ok) throw new VoiceProviderError(`Voice service returned ${response.status}.`);
  return response;
}

export async function transcribeAudio(audio: Buffer, format: string, language: VoiceLanguage): Promise<string> {
  const response = await callAudio("/audio/transcriptions", {
    model: format === "webm" || format === "ogg" ? browserSttModel : sttModel,
    input_audio: { data: audio.toString("base64"), format }, language,
  });
  let value: unknown;
  try { value = await response.json(); } catch { throw new VoiceProviderError("Voice service returned an invalid transcript."); }
  if (!value || typeof value !== "object" || !("text" in value) || typeof value.text !== "string") {
    throw new VoiceProviderError("Voice service returned an invalid transcript.");
  }
  return value.text.trim().slice(0, 500);
}

export async function synthesizeSpeech(text: string, language: VoiceLanguage): Promise<Buffer> {
  const response = await callAudio("/audio/speech", {
    model: ttsModel, input: text, voice: voice[language], response_format: "mp3",
  });
  const type = response.headers.get("content-type") ?? "";
  if (!type.startsWith("audio/") && type !== "application/octet-stream") throw new VoiceProviderError("Voice service returned non-audio data.");
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > 2_000_000) throw new VoiceProviderError("Voice service returned invalid audio.");
  return buffer;
}
