import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { promisify } from "node:util";
import type { PoolClient } from "pg";
import { z } from "zod";
import { pool } from "./db.js";

const scrypt = promisify(scryptCallback);
const credentials = z.object({ email: z.email().max(254), password: z.string().min(10).max(128) });
const registration = credentials.extend({ name: z.string().trim().min(1).max(100) });
const lifetimeSeconds = 7 * 24 * 60 * 60;

function json(res: ServerResponse, status: number, value: unknown, cookie?: string) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...(cookie ? { "set-cookie": cookie } : {}) });
  res.end(JSON.stringify(value));
}

async function readBody(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) throw new Error("Request body too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}

function tokenFromCookie(req: IncomingMessage): string | null {
  const part = req.headers.cookie?.split(";").map(item => item.trim()).find(item => item.startsWith("sixdots_session="));
  const token = part?.slice("sixdots_session=".length);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}

function hashToken(token: string) { return createHash("sha256").update(token).digest("hex"); }

function cookieHeader(token: string, req: IncomingMessage, maxAge = lifetimeSeconds) {
  const secure = "encrypted" in req.socket && req.socket.encrypted === true ? "; Secure" : "";
  return `sixdots_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}

async function createSession(db: PoolClient, userId: number, req: IncomingMessage) {
  const token = randomBytes(32).toString("hex");
  await db.query("INSERT INTO auth_session (token_hash,user_id,expires_at) VALUES ($1,$2,now()+interval '7 days')", [hashToken(token), userId]);
  return cookieHeader(token, req);
}

export interface AuthUser { user_id: number; name: string; email: string }

export async function getAuthUser(req: IncomingMessage): Promise<AuthUser | null> {
  const token = tokenFromCookie(req);
  if (!token) return null;
  const result = await pool.query(`SELECT u.user_id,u.name,u.email FROM auth_session s
    JOIN "user" u ON u.user_id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()`, [hashToken(token)]);
  return result.rows[0] ?? null;
}

export async function handleAuth(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  if (!path.startsWith("/api/auth/")) return false;
  try {
    if (path === "/api/auth/me" && req.method === "GET") {
      const user = await getAuthUser(req);
      json(res, user ? 200 : 401, user ?? { error: "Sign in required." });
    } else if (path === "/api/auth/register" && req.method === "POST") {
      const input = registration.parse(await readBody(req));
      const salt = randomBytes(16).toString("hex");
      const hash = (await scrypt(input.password, salt, 64) as Buffer).toString("hex");
      const db = await pool.connect();
      try {
        await db.query("BEGIN");
        const user = await db.query("INSERT INTO \"user\" (name,email) VALUES ($1,$2) RETURNING user_id,name,email", [input.name, input.email.toLowerCase()]);
        await db.query("INSERT INTO auth_credential (user_id,password_salt,password_hash) VALUES ($1,$2,$3)", [user.rows[0].user_id, salt, hash]);
        const cookie = await createSession(db, user.rows[0].user_id, req);
        await db.query("COMMIT");
        json(res, 201, user.rows[0], cookie);
      } catch (error) { await db.query("ROLLBACK"); throw error; }
      finally { db.release(); }
    } else if (path === "/api/auth/login" && req.method === "POST") {
      const input = credentials.parse(await readBody(req));
      const result = await pool.query(`SELECT u.user_id,u.name,u.email,c.password_salt,c.password_hash
        FROM "user" u JOIN auth_credential c ON c.user_id=u.user_id WHERE u.email=$1`, [input.email.toLowerCase()]);
      const user = result.rows[0];
      const candidate = (await scrypt(input.password, user?.password_salt ?? "invalid", 64) as Buffer);
      const expected = user ? Buffer.from(user.password_hash, "hex") : Buffer.alloc(64);
      if (!user || expected.length !== candidate.length || !timingSafeEqual(candidate, expected)) {
        json(res, 401, { error: "Email or password is incorrect." });
        return true;
      }
      const db = await pool.connect();
      try {
        const cookie = await createSession(db, user.user_id, req);
        json(res, 200, { user_id: user.user_id, name: user.name, email: user.email }, cookie);
      } finally { db.release(); }
    } else if (path === "/api/auth/logout" && req.method === "POST") {
      const token = tokenFromCookie(req);
      if (token) await pool.query("DELETE FROM auth_session WHERE token_hash=$1", [hashToken(token)]);
      json(res, 200, { signedOut: true }, cookieHeader("", req, 0));
    } else { json(res, 404, { error: "Endpoint not found." }); }
  } catch (error) {
    if (error instanceof z.ZodError) json(res, 400, { error: "Check the form fields.", details: error.flatten() });
    else if (error instanceof SyntaxError) json(res, 400, { error: "Expected valid JSON." });
    else if (error instanceof Error && error.message === "Request body too large.") json(res, 413, { error: error.message });
    else if (error && typeof error === "object" && "code" in error && error.code === "23505") json(res, 409, { error: "An account with that email already exists." });
    else { console.error(error); json(res, 500, { error: "Internal server error." }); }
  }
  return true;
}
