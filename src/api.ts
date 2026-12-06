import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { getAuthUser, handleAuth } from "./auth.js";
import { pool } from "./db.js";
import { HttpError, sendJson as send } from "./http.js";
import { handleLearningApi } from "./learning-api.js";
import { AIError } from "./services/ai/errors.js";
import { handleVoiceApi } from "./voice-api.js";
import { VoiceProviderError } from "./voice-provider.js";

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
    if (await handleVoiceApi(req, res, user)) return true;
    if (!user) {
      send(res, 401, { error: "Sign in required." });
      return true;
    }
    if (await handleLearningApi(req, res, user)) return true;
    send(res, 404, { error: "Endpoint not found." });
  } catch (error) {
    if (error instanceof z.ZodError) send(res, 400, { error: "Invalid input.", details: error.flatten() });
    else if (error instanceof HttpError) send(res, error.status, { error: error.message });
    else if (error instanceof VoiceProviderError) send(res, 503, { error: error.message });
    else if (error instanceof AIError) send(res, 503, { error: error.message });
    else { console.error(error); send(res, 500, { error: "Internal server error." }); }
  }
  return true;
}
