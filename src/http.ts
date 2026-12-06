import type { IncomingMessage, ServerResponse } from "node:http";

export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export class BodyTooLargeError extends Error {
  constructor(message = "Request body too large.") {
    super(message);
  }
}

export function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(data));
}

export async function readRequestBytes(req: IncomingMessage, maxBytes: number, message?: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new BodyTooLargeError(message);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJsonRequest(req: IncomingMessage, maxBytes = 16_384): Promise<unknown> {
  let bytes: Buffer;
  try {
    bytes = await readRequestBytes(req, maxBytes);
  } catch (error) {
    if (error instanceof BodyTooLargeError) throw new HttpError(413, "Request body too large.");
    throw error;
  }

  try {
    return JSON.parse(bytes.toString("utf8")) as unknown;
  } catch {
    throw new HttpError(400, "Expected valid JSON.");
  }
}
