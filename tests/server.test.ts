import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";

test("scaffold serves health endpoint", async () => {
  const child = spawn(process.execPath, ["dist/src/server.js"], {
    env: { ...process.env, PORT: "0", DATABASE_URL: process.env.DATABASE_URL ?? "postgres://test@localhost:1/test" },
    stdio: ["ignore", "pipe", "pipe"],
  });

  try {
    const [chunk] = await once(child.stdout, "data");
    const port = Number(String(chunk).trim().match(/:(\d+)$/)?.[1]);
    assert.ok(port > 0);
    const response = await fetch(`http://localhost:${port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });
  } finally {
    child.kill();
    await once(child, "exit");
  }
});
