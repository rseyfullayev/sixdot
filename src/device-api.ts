import type { IncomingMessage, ServerResponse } from "node:http";
import { z } from "zod";
import { getAuthUser } from "./auth.js";
import { pool } from "./db.js";
import { DeviceBridge } from "./device-bridge.js";
import { serialAdapter } from "./device-serial.js";

export const deviceBridge = new DeviceBridge(serialAdapter);
const idBody = z.object({ id: z.string().min(1).max(200) });
const requestBody = z.object({ requestId: z.uuid() });
const claimBody = z.object({ clientId: z.uuid() });
const streams = new Map<string, number>();

function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(value));
}
async function body(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let length = 0;
  for await (const chunk of req) {
    length += chunk.length;
    if (length > 1024) throw new Error("Request too large.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
function localOrigin(req: IncomingMessage) {
  const raw = req.headers.origin;
  if (!raw || !req.headers.host) return false;
  try {
    const origin = new URL(raw);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(origin.hostname);
    const allowedPorts = new Set(["5173", String(process.env.PORT ?? 3000)]);
    return local && (origin.host === req.headers.host || allowedPorts.has(origin.port) || origin.origin === process.env.WEB_ORIGIN);
  }
  catch { return false; }
}
function localHost(req: IncomingMessage) {
  try { return ["localhost", "127.0.0.1", "[::1]"].includes(new URL("http://" + req.headers.host).hostname); }
  catch { return false; }
}
function streamKey(userId: number, clientId: string) { return String(userId) + ":" + clientId; }

export async function handleDeviceApi(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (!url.pathname.startsWith("/api/device/")) return false;
  try {
    if (!localHost(req)) { json(res, 403, { error: "USB device control is available only on this Mac through localhost." }); return true; }
    const user = await getAuthUser(req);
    if (!user) { json(res, 401, { error: "Sign in required." }); return true; }
    const path = url.pathname;
    if (req.method === "GET" && path === "/api/device/status") {
      json(res, 200, deviceBridge.status(user.user_id));
    } else if (req.method === "GET" && path === "/api/device/ports") {
      json(res, 200, { ports: await deviceBridge.listPorts() });
    } else if (req.method === "GET" && path === "/api/device/events") {
      const clientId = z.uuid().parse(url.searchParams.get("clientId"));
      const key = streamKey(user.user_id, clientId);
      streams.set(key, (streams.get(key) ?? 0) + 1);
      res.writeHead(200, { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", connection: "keep-alive", "x-accel-buffering": "no" });
      const send = (name: string, value: unknown) => { if (!res.destroyed) res.write("event: " + name + "\ndata: " + JSON.stringify(value) + "\n\n"); };
      const unsubscribe = deviceBridge.subscribe(event => {
        if (event.kind === "status") send("status", deviceBridge.status(user.user_id));
        else if (deviceBridge.mayReceiveInput(user.user_id, clientId)) send("input", { ...event.input, connectionId: event.connectionId });
      });
      const heartbeat = setInterval(() => { if (!res.destroyed) res.write(": keepalive\n\n"); }, 20_000);
      res.on("close", () => {
        clearInterval(heartbeat); unsubscribe();
        const count = (streams.get(key) ?? 1) - 1;
        if (count > 0) streams.set(key, count); else streams.delete(key);
        setTimeout(() => { if (!streams.has(key)) deviceBridge.release(user.user_id, clientId); }, 500);
        setTimeout(() => {
          const hasOwnerStream = [...streams.keys()].some(candidate => candidate.startsWith(String(user.user_id) + ":"));
          if (!hasOwnerStream && deviceBridge.status(user.user_id).phase === "connected") void deviceBridge.disconnect(user.user_id);
        }, 30_000).unref();
      });
      send("status", deviceBridge.status(user.user_id));
    } else if (req.method === "POST") {
      if (!localOrigin(req)) { json(res, 403, { error: "Connect the device from localhost on this Mac." }); return true; }
      if (path === "/api/device/request") {
        const { id } = idBody.parse(await body(req));
        json(res, 200, await deviceBridge.request(user.user_id, id));
      } else if (path === "/api/device/approve") {
        const { requestId } = requestBody.parse(await body(req));
        json(res, 200, await deviceBridge.approve(user.user_id, requestId, async (id, firmwareVersion) => {
          const result = await pool.query("INSERT INTO device (serial_number,firmware_version) VALUES ($1,$2) ON CONFLICT (serial_number) DO UPDATE SET firmware_version=EXCLUDED.firmware_version RETURNING device_id", [id, firmwareVersion]);
          return result.rows[0].device_id as number;
        }));
      } else if (path === "/api/device/reject") {
        const { requestId } = requestBody.parse(await body(req));
        deviceBridge.reject(user.user_id, requestId);
        json(res, 200, deviceBridge.status(user.user_id));
      } else if (path === "/api/device/disconnect") {
        await deviceBridge.disconnect(user.user_id);
        json(res, 200, deviceBridge.status(user.user_id));
      } else if (path === "/api/device/claim") {
        const { clientId } = claimBody.parse(await body(req));
        if (!streams.has(streamKey(user.user_id, clientId))) throw new Error("Open the device event stream first.");
        deviceBridge.claim(user.user_id, clientId);
        json(res, 200, deviceBridge.status(user.user_id));
      } else json(res, 404, { error: "Endpoint not found." });
    } else json(res, 404, { error: "Endpoint not found." });
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) json(res, 400, { error: "Invalid device request." });
    else json(res, 409, { error: error instanceof Error ? error.message : "Device operation failed." });
  }
  return true;
}
