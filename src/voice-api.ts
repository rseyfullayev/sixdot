import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import type { AuthUser } from "./auth.js";
import { pool } from "./db.js";
import { BodyTooLargeError, HttpError, readJsonRequest, readRequestBytes, sendJson } from "./http.js";
import { interpretVoiceCommand, resolveVoiceIntent, voiceIntent, type VoiceContext, type VoiceLesson } from "./voice-navigation.js";
import { synthesizeSpeech, transcribeAudio } from "./voice-provider.js";

const languageSchema = z.enum(["en", "tr"]);
const routeSchema = z.string().max(100).regex(/^\/(?:$|login$|register$|dashboard$|walkthrough$|lessons(?:\/\d+)?$|practice$|progress$|settings$)/);
const commandSchema = z.object({
  transcript: z.string().trim().min(1).max(500),
  language: languageSchema,
  currentRoute: routeSchema,
});
const speechSchema = z.object({ ...voiceIntent.shape, language: languageSchema, currentRoute: routeSchema });
const audioFormats: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/wav": "wav",
  "audio/mpeg": "mp3",
};
const voiceLimits = new Map<string, { started: number; count: number }>();

function limitVoice(req: IncomingMessage) {
  const key = req.socket.remoteAddress ?? "local";
  const now = Date.now();
  const state = voiceLimits.get(key);
  if (!state || now - state.started > 60_000) {
    voiceLimits.set(key, { started: now, count: 1 });
    return;
  }
  if (++state.count > 60) throw new HttpError(429, "Too many voice requests. Please wait a moment.");
}

async function voiceContext(currentRoute: string, authenticated: boolean): Promise<VoiceContext> {
  const result = await pool.query(`SELECT l.lesson_id,l.title,array_agg(c.letter ORDER BY c.letter) FILTER (WHERE c.letter IS NOT NULL) AS letters
    FROM lesson l LEFT JOIN lesson_character lc ON lc.lesson_id=l.lesson_id
    LEFT JOIN character c ON c.character_id=lc.character_id
    GROUP BY l.lesson_id ORDER BY l.sequence_number`);
  const lessons: VoiceLesson[] = result.rows.map((row) => ({
    lessonId: row.lesson_id,
    title: row.title,
    letters: row.letters ?? [],
  }));
  return { currentRoute, authenticated, lessons };
}

async function readAudio(req: IncomingMessage): Promise<Buffer> {
  try {
    const audio = await readRequestBytes(req, 2_000_000, "Recording is too large. Try a shorter command.");
    if (audio.length < 100) throw new HttpError(400, "Recording is empty or too short.");
    return audio;
  } catch (error) {
    if (error instanceof BodyTooLargeError) throw new HttpError(413, error.message);
    throw error;
  }
}

export async function handleVoiceApi(
  req: IncomingMessage,
  res: ServerResponse,
  user: AuthUser | null,
): Promise<boolean> {
  const { pathname } = new URL(req.url ?? "/", "http://localhost");

  if (pathname === "/api/voice/transcribe" && req.method === "POST") {
    limitVoice(req);
    const mime = (req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
    const format = audioFormats[mime];
    if (!format) throw new HttpError(415, "Unsupported recording format.");
    const language = languageSchema.parse(req.headers["x-voice-language"]);
    const transcript = await transcribeAudio(await readAudio(req), format, language);
    if (!transcript) throw new HttpError(422, "No speech was detected. Please try again.");
    sendJson(res, 200, { transcript });
    return true;
  }

  if (pathname === "/api/voice/interpret" && req.method === "POST") {
    limitVoice(req);
    const input = commandSchema.parse(await readJsonRequest(req));
    const context = await voiceContext(input.currentRoute, Boolean(user));
    const intent = await interpretVoiceCommand(input.transcript, input.language, context);
    sendJson(res, 200, { transcript: input.transcript, ...intent });
    return true;
  }

  if (pathname === "/api/voice/speak" && req.method === "POST") {
    limitVoice(req);
    const input = speechSchema.parse(await readJsonRequest(req));
    const context = await voiceContext(input.currentRoute, Boolean(user));
    const result = resolveVoiceIntent(input, input.language, context);
    const audio = await synthesizeSpeech(result.reply, input.language);
    res.writeHead(200, {
      "content-type": "audio/mpeg",
      "content-length": audio.length,
      "cache-control": "no-store",
    });
    res.end(audio);
    return true;
  }

  return false;
}
