import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { pool } from "./db.js";
import { nextHalfLife, predictedRecall, type Knowledge } from "./learning.js";
import { generateJSON } from "./services/ai/index.js";
import { AIError } from "./services/ai/errors.js";
import { getAuthUser, handleAuth } from "./auth.js";
import { interpretVoiceCommand, resolveVoiceIntent, voiceIntent, type VoiceContext, type VoiceLesson } from "./voice-navigation.js";
import { synthesizeSpeech, transcribeAudio, VoiceProviderError } from "./voice-provider.js";
import { deviceBridge } from "./device-api.js";

class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(data));
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) throw new HttpError(413, "Request body too large.");
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw new HttpError(400, "Expected valid JSON."); }
}

function positiveId(raw: string): number {
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) throw new HttpError(400, "Invalid ID.");
  return value;
}

const sessionSchema = z.object({ lessonId: z.number().int().positive(), deviceClientId: z.uuid().optional() });
const attemptSchema = z.object({ mask: z.number().int().min(0).max(63), hintUsed: z.boolean(), responseTimeMs: z.number().int().min(0).max(600_000) });
const settingsSchema = z.object({ audioEnabled: z.boolean(), dailyGoal: z.number().int().min(1).max(30) });
const languageSchema = z.enum(["en", "tr"]);
const voiceCommandSchema = z.object({ transcript: z.string().trim().min(1).max(500), language: languageSchema, currentRoute: z.string().max(100).regex(/^\/(?:$|login$|register$|dashboard$|walkthrough$|lessons(?:\/\d+)?$|practice$|progress$|settings$)/) });
const voiceSpeechSchema = z.object({ ...voiceIntent.shape, language: languageSchema, currentRoute: voiceCommandSchema.shape.currentRoute });
const audioFormats: Record<string, string> = { "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/wav": "wav", "audio/mpeg": "mp3" };
const voiceLimits = new Map<string, { started: number; count: number }>();

function limitVoice(req: IncomingMessage) {
  const key = req.socket.remoteAddress ?? "local";
  const now = Date.now();
  const state = voiceLimits.get(key);
  if (!state || now - state.started > 60_000) { voiceLimits.set(key, { started: now, count: 1 }); return; }
  if (++state.count > 60) throw new HttpError(429, "Too many voice requests. Please wait a moment.");
}

async function voiceContext(currentRoute: string, authenticated: boolean): Promise<VoiceContext> {
  const result = await pool.query(`SELECT l.lesson_id,l.title,array_agg(c.letter ORDER BY c.letter) FILTER (WHERE c.letter IS NOT NULL) AS letters
    FROM lesson l LEFT JOIN lesson_character lc ON lc.lesson_id=l.lesson_id
    LEFT JOIN character c ON c.character_id=lc.character_id
    GROUP BY l.lesson_id ORDER BY l.sequence_number`);
  const lessons: VoiceLesson[] = result.rows.map(row => ({ lessonId: row.lesson_id, title: row.title, letters: row.letters ?? [] }));
  return { currentRoute, authenticated, lessons };
}

async function readAudio(req: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 2_000_000) throw new HttpError(413, "Recording is too large. Try a shorter command.");
    chunks.push(chunk);
  }
  if (size < 100) throw new HttpError(400, "Recording is empty or too short.");
  return Buffer.concat(chunks);
}

async function nextExercise(sessionId: number, userId: number, orderedLesson = false) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const session = await db.query("SELECT * FROM session WHERE session_id=$1 AND user_id=$2 FOR UPDATE", [sessionId, userId]);
    const currentSession = session.rows[0];
    if (!currentSession) throw new HttpError(404, "Session not found.");
    if (currentSession.completed_at) { await db.query("COMMIT"); return { completed: true }; }
    const previous = await db.query(`SELECT e.exercise_id, e.sequence_number, e.predicted_recall, e.exercise_type,
      c.letter, c.braille_mask,
      EXISTS(SELECT 1 FROM attempt a WHERE a.exercise_id=e.exercise_id AND a.is_correct) AS solved
      FROM exercise e JOIN character c ON c.character_id=e.character_id
      WHERE e.session_id=$1 ORDER BY e.sequence_number DESC LIMIT 1`, [sessionId]);
    const last = previous.rows[0];
    if (last && !last.solved) { await db.query("COMMIT"); return { completed: false, exercise: last }; }
    const choices = await db.query(`SELECT c.character_id, c.letter, c.braille_mask,
      uk.correct_count, uk.incorrect_count, uk.half_life, uk.last_reviewed_at
      FROM lesson_character lc JOIN character c ON c.character_id=lc.character_id
      LEFT JOIN user_knowledge uk ON uk.character_id=c.character_id AND uk.user_id=$2
      WHERE lc.lesson_id=$1 AND NOT EXISTS (
        SELECT 1 FROM exercise e JOIN attempt a ON a.exercise_id=e.exercise_id AND a.is_correct
        WHERE e.session_id=$3 AND e.character_id=c.character_id)
      ORDER BY c.letter`, [currentSession.lesson_id, currentSession.user_id, sessionId]);
    if (!choices.rows.length) {
      await db.query("UPDATE session SET completed_at=now() WHERE session_id=$1", [sessionId]);
      await db.query("COMMIT");
      return { completed: true };
    }
    const ranked = choices.rows.map(row => ({ ...row, recall: predictedRecall(row.last_reviewed_at ? {
      correct_count: row.correct_count, incorrect_count: row.incorrect_count,
      half_life: row.half_life, last_reviewed_at: row.last_reviewed_at,
    } as Knowledge : null) })).sort((a, b) => a.recall - b.recall || a.letter.localeCompare(b.letter));
    const choice = orderedLesson
      ? ranked.sort((a, b) => a.letter.localeCompare(b.letter))[0]!
      : ranked[0]!;
    const exerciseType = choice.correct_count ? "recall" : "guided";
    const sequence = Number(last?.sequence_number ?? 0) + 1;
    const created = await db.query(`INSERT INTO exercise (session_id,character_id,sequence_number,predicted_recall,exercise_type)
      VALUES ($1,$2,$3,$4,$5) RETURNING exercise_id`, [sessionId, choice.character_id, sequence, choice.recall, exerciseType]);
    await db.query("COMMIT");
    return { completed: false, exercise: { exercise_id: created.rows[0].exercise_id,
      sequence_number: sequence, predicted_recall: choice.recall, exercise_type: exerciseType,
      letter: choice.letter, braille_mask: choice.braille_mask } };
  } catch (error) { await db.query("ROLLBACK"); throw error; }
  finally { db.release(); }
}

async function submitAttempt(exerciseId: number, userId: number, raw: unknown) {
  const input = attemptSchema.parse(raw);
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const result = await db.query(`SELECT e.*, c.letter, c.braille_mask, s.user_id, s.completed_at
      FROM exercise e JOIN character c ON c.character_id=e.character_id
      JOIN session s ON s.session_id=e.session_id WHERE e.exercise_id=$1 AND s.user_id=$2 FOR UPDATE OF e`, [exerciseId, userId]);
    const exercise = result.rows[0];
    if (!exercise) throw new HttpError(404, "Exercise not found.");
    if (exercise.completed_at) throw new HttpError(409, "Session has ended.");
    const solved = await db.query("SELECT 1 FROM attempt WHERE exercise_id=$1 AND is_correct LIMIT 1", [exerciseId]);
    if (solved.rows.length) throw new HttpError(409, "Exercise already solved.");
    const correct = input.mask === exercise.braille_mask;
    const attempt = await db.query(`INSERT INTO attempt (exercise_id,submitted_mask,is_correct,hint_used,response_time_ms)
      VALUES ($1,$2,$3,$4,$5) RETURNING attempt_id,submitted_at`,
    [exerciseId, input.mask, correct, input.hintUsed, input.responseTimeMs]);
    const knowledge = await db.query("SELECT half_life FROM user_knowledge WHERE user_id=$1 AND character_id=$2 FOR UPDATE", [exercise.user_id, exercise.character_id]);
    const halfLife = nextHalfLife(knowledge.rows[0]?.half_life ?? 1, correct, input.hintUsed);
    await db.query(`INSERT INTO user_knowledge (user_id,character_id,correct_count,incorrect_count,half_life,last_reviewed_at)
      VALUES ($1,$2,$3,$4,$5,now()) ON CONFLICT (user_id,character_id) DO UPDATE SET
      correct_count=user_knowledge.correct_count+EXCLUDED.correct_count,
      incorrect_count=user_knowledge.incorrect_count+EXCLUDED.incorrect_count,
      half_life=EXCLUDED.half_life,last_reviewed_at=now()`,
    [exercise.user_id, exercise.character_id, correct ? 1 : 0, correct ? 0 : 1, halfLife]);
    await db.query("COMMIT");
    return { ...attempt.rows[0], isCorrect: correct, expectedMask: exercise.braille_mask,
      letter: exercise.letter, message: correct ? `Yes. That is ${exercise.letter}.` : `Not yet. Try ${exercise.letter} again.`, halfLife };
  } catch (error) { await db.query("ROLLBACK"); throw error; }
  finally { db.release(); }
}

async function aiHint(exerciseId: number, userId: number, language: "en" | "tr") {
  const result = await pool.query(`SELECT c.letter,c.braille_mask,
    (SELECT a.submitted_mask FROM attempt a WHERE a.exercise_id=e.exercise_id ORDER BY a.submitted_at DESC LIMIT 1) AS last_mask
    FROM exercise e JOIN character c ON c.character_id=e.character_id
    JOIN session s ON s.session_id=e.session_id WHERE e.exercise_id=$1 AND s.user_id=$2`, [exerciseId, userId]);
  const exercise = result.rows[0];
  if (!exercise) throw new HttpError(404, "Exercise not found.");
  const dots = Array.from({ length: 6 }, (_, i) => i + 1).filter(i => exercise.braille_mask & (1 << (i - 1))).join(", ");
  const schema = z.object({ hint: z.string().min(10).max(220), practiceTip: z.string().min(10).max(220) });
  try {
    const response = await generateJSON({
      prompt: `Braille letter ${exercise.letter} has raised dots ${dots}. Last submitted six-bit mask: ${exercise.last_mask ?? "none"}. Give one concise spoken hint and a tactile practice tip. Never change the correct dots. Write both fields in ${language === "tr" ? "Turkish" : "English"}.`,
      systemPrompt: "You are a precise Braille coach. Use plain language for screen readers. One short sentence per field. Keep the Braille letter and dot numbers accurate.",
      schema, maxTokens: 4096, reasoningEffort: "low", temperature: 0.3,
    });
    return { ...response.data, model: response.model, usage: response.usage };
  } catch (error) {
    if (!(error instanceof AIError) || error.code !== "EMPTY") throw error;
    console.error("[AI_HINT_EMPTY] Muse returned empty content; using a Braille-dot fallback.");
    return language === "tr"
      ? { hint: `${exercise.letter} harfi için ${dots} numaralı kabartı noktalarını hisset.`,
        practiceTip: "Noktaları yukarıdan aşağıya sırayla bul, sonra birlikte bas.", model: "Built-in fallback" }
      : { hint: `For ${exercise.letter}, feel the raised dots ${dots}.`,
        practiceTip: `Trace dots ${dots} from top to bottom, then press them together.`, model: "Built-in fallback" };
  }
}

export async function handleApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (!path.startsWith("/api/")) return false;
  try {
    if (await handleAuth(req, res, path)) return true;
    if (path === "/api/health" && req.method === "GET") {
      await pool.query("SELECT 1");
      send(res, 200, { status: "ok", database: "connected" });
      return true;
    }
    const user = await getAuthUser(req);
    if (path === "/api/voice/transcribe" && req.method === "POST") {
      limitVoice(req);
      const mime = (req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase();
      const format = audioFormats[mime];
      if (!format) throw new HttpError(415, "Unsupported recording format.");
      const language = languageSchema.parse(req.headers["x-voice-language"]);
      const transcript = await transcribeAudio(await readAudio(req), format, language);
      if (!transcript) throw new HttpError(422, "No speech was detected. Please try again.");
      send(res, 200, { transcript });
    } else if (path === "/api/voice/interpret" && req.method === "POST") {
      limitVoice(req);
      const input = voiceCommandSchema.parse(await readBody(req));
      const context = await voiceContext(input.currentRoute, Boolean(user));
      send(res, 200, { transcript: input.transcript, ...(await interpretVoiceCommand(input.transcript, input.language, context)) });
    } else if (path === "/api/voice/speak" && req.method === "POST") {
      limitVoice(req);
      const input = voiceSpeechSchema.parse(await readBody(req));
      const context = await voiceContext(input.currentRoute, Boolean(user));
      const result = resolveVoiceIntent(input, input.language, context);
      const audio = await synthesizeSpeech(result.reply, input.language);
      res.writeHead(200, { "content-type": "audio/mpeg", "content-length": audio.length, "cache-control": "no-store" });
      res.end(audio);
    } else if (!user) { send(res, 401, { error: "Sign in required." }); return true;
    } else if (path === "/api/lessons" && req.method === "GET") {
      const result = await pool.query(`SELECT l.*,count(DISTINCT lc.character_id)::int AS character_count,
        EXISTS(SELECT 1 FROM session s WHERE s.lesson_id=l.lesson_id AND s.user_id=$1 AND s.completed_at IS NOT NULL) AS completed
        FROM lesson l LEFT JOIN lesson_character lc ON lc.lesson_id=l.lesson_id
        GROUP BY l.lesson_id ORDER BY l.sequence_number`, [user.user_id]);
      send(res, 200, result.rows);
    } else if (/^\/api\/lessons\/\d+$/.test(path) && req.method === "GET") {
      const lessonId = positiveId(path.split("/")[3]!);
      const lesson = await pool.query("SELECT * FROM lesson WHERE lesson_id=$1", [lessonId]);
      if (!lesson.rows[0]) throw new HttpError(404, "Lesson not found.");
      const characters = await pool.query(`SELECT c.letter,c.braille_mask FROM lesson_character lc
        JOIN character c ON c.character_id=lc.character_id WHERE lc.lesson_id=$1 ORDER BY c.letter`, [lessonId]);
      send(res, 200, { ...lesson.rows[0], characters: characters.rows });
    } else if (path === "/api/sessions" && req.method === "POST") {
      const input = sessionSchema.parse(await readBody(req));
      const connectedDeviceId = deviceBridge.deviceIdFor(user.user_id, input.deviceClientId);
      const device = connectedDeviceId ? { rows: [{ device_id: connectedDeviceId }] } : await pool.query("SELECT device_id FROM device WHERE serial_number='VIRTUAL-001'");
      if (!device.rows[0]) throw new HttpError(500, "Virtual device seed is missing.");
      const result = await pool.query(`INSERT INTO session (user_id,lesson_id,device_id) VALUES ($1,$2,$3)
        RETURNING session_id,started_at`, [user.user_id, input.lessonId, device.rows[0].device_id]);
      send(res, 201, result.rows[0]);
    } else if (/^\/api\/sessions\/\d+\/next$/.test(path) && req.method === "POST") {
      const orderedLesson = new URL(req.url ?? "/", "http://localhost").searchParams.get("order") === "lesson";
      send(res, 200, await nextExercise(positiveId(path.split("/")[3]!), user.user_id, orderedLesson));
    } else if (path === "/api/progress" && req.method === "GET") {
      const result = await pool.query(`SELECT c.letter,c.braille_mask,uk.correct_count,uk.incorrect_count,uk.half_life,uk.last_reviewed_at
        FROM user_knowledge uk JOIN character c ON c.character_id=uk.character_id
        WHERE uk.user_id=$1 ORDER BY c.letter`, [user.user_id]);
      send(res, 200, result.rows.map(row => ({ ...row, predicted_recall: predictedRecall(row as Knowledge) })));
    } else if (path === "/api/overview" && req.method === "GET") {
      const daily = await pool.query(`SELECT count(*) FILTER (WHERE a.is_correct)::int AS correct_today,
        count(*)::int AS attempts_today FROM attempt a JOIN exercise e ON e.exercise_id=a.exercise_id
        JOIN session s ON s.session_id=e.session_id WHERE s.user_id=$1 AND a.submitted_at >= date_trunc('day', now())`, [user.user_id]);
      const preferences = await pool.query("SELECT daily_goal FROM user_preference WHERE user_id=$1", [user.user_id]);
      const completed = await pool.query("SELECT count(DISTINCT lesson_id)::int AS count FROM session WHERE user_id=$1 AND completed_at IS NOT NULL", [user.user_id]);
      send(res, 200, { ...daily.rows[0], daily_goal: preferences.rows[0]?.daily_goal ?? 5, completed_lessons: completed.rows[0].count });
    } else if (path === "/api/settings" && req.method === "GET") {
      const settings = await pool.query("SELECT audio_enabled,daily_goal FROM user_preference WHERE user_id=$1", [user.user_id]);
      const devices = await pool.query("SELECT device_id,serial_number,firmware_version FROM device ORDER BY device_id");
      send(res, 200, { audioEnabled: settings.rows[0]?.audio_enabled ?? true, dailyGoal: settings.rows[0]?.daily_goal ?? 5, devices: devices.rows });
    } else if (path === "/api/settings" && req.method === "PUT") {
      const input = settingsSchema.parse(await readBody(req));
      await pool.query(`INSERT INTO user_preference (user_id,audio_enabled,daily_goal) VALUES ($1,$2,$3)
        ON CONFLICT (user_id) DO UPDATE SET audio_enabled=EXCLUDED.audio_enabled,daily_goal=EXCLUDED.daily_goal`,
      [user.user_id, input.audioEnabled, input.dailyGoal]);
      send(res, 200, input);
    } else if (/^\/api\/exercises\/\d+\/attempts$/.test(path) && req.method === "POST") {
      send(res, 201, await submitAttempt(positiveId(path.split("/")[3]!), user.user_id, await readBody(req)));
    } else if (/^\/api\/exercises\/\d+\/hint$/.test(path) && req.method === "POST") {
      const { language } = z.object({ language: z.enum(["en", "tr"]) }).parse(await readBody(req));
      send(res, 200, await aiHint(positiveId(path.split("/")[3]!), user.user_id, language));
    } else { send(res, 404, { error: "Endpoint not found." }); }
  } catch (error) {
    if (error instanceof z.ZodError) send(res, 400, { error: "Invalid input.", details: error.flatten() });
    else if (error instanceof HttpError) send(res, error.status, { error: error.message });
    else if (error instanceof VoiceProviderError) send(res, 503, { error: error.message });
    else if (error instanceof Error && error.name === "AIError") send(res, 503, { error: error.message });
    else { console.error(error); send(res, 500, { error: "Internal server error." }); }
  }
  return true;
}
