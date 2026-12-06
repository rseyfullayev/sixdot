import assert from "node:assert/strict";
import { test } from "node:test";
import { DeviceBridge, type PortAdapter, type PortConnection } from "../src/device-bridge.js";
import { DeviceLineFramer, parseDeviceLine } from "../src/device-protocol.js";

class FakePort implements PortConnection {
  written: string[] = [];
  closed = false;
  onLine: ((line: string) => void) | null = null;
  onClose: (() => void) | null = null;
  write(value: string) { this.written.push(value); }
  async close() { this.closed = true; this.onClose?.(); }
  emit(line: string) { this.onLine?.(line); }
  unplug() { this.onClose?.(); }
}

function fixture() {
  const port = new FakePort();
  const adapter: PortAdapter = {
    list: async () => [{ id: "/dev/cu.usbserial-test", label: "Nano USB" }],
    open: async (_id, onLine, onClose) => { port.onLine = onLine; port.onClose = onClose; return port; },
  };
  return { bridge: new DeviceBridge(adapter), port };
}

test("versioned Nano messages accept only known bounded actions", () => {
  assert.deepEqual(parseDeviceLine("HELLO,1,SIXDOT-DEMO,1.0"), { type: "hello", deviceId: "SIXDOT-DEMO", firmwareVersion: "1.0" });
  assert.deepEqual(parseDeviceLine("HELLO,1,SIXDOTS-DEMO,1.0"), { type: "hello", deviceId: "SIXDOTS-DEMO", firmwareVersion: "1.0" });
  assert.deepEqual(parseDeviceLine("E,7,DOT,6"), { type: "dot", dot: 6, sequence: 7 });
  assert.deepEqual(parseDeviceLine("E,8,CONFIRM"), { type: "confirm", sequence: 8 });
  for (const value of ["E,8,DOT,7", "E,8,DOT,0", "E,-1,CLEAR", "E,1,DELETE", "HELLO,2,SIXDOTS-DEMO,1.0", "x".repeat(81)]) {
    assert.equal(parseDeviceLine(value), null, value);
  }
});

test("serial framing handles split lines and discards an oversized line", () => {
  const lines: string[] = [];
  const framer = new DeviceLineFramer(line => lines.push(line));
  framer.push(Buffer.from("HELLO,1,SIX"));
  framer.push(Buffer.from("DOTS-DEMO,1.0\r\n"));
  framer.push(Buffer.from("x".repeat(200) + "\nE,1,DOT,2\n"));
  assert.deepEqual(lines, ["HELLO,1,SIXDOT-DEMO,1.0", "E,1,DOT,2"]);
});

test("connection waits for approval and a valid handshake before delivering input", async () => {
  const { bridge, port } = fixture();
  const events: string[] = [];
  bridge.subscribe(event => { if (event.kind === "input") events.push(event.input.type); });
  await assert.rejects(bridge.request(1, "/dev/not-discovered"), /Select an available/);
  const pending = await bridge.request(1, "/dev/cu.usbserial-test");
  assert.equal(pending.phase, "waiting_approval");
  assert.equal(port.written.length, 0);
  await assert.rejects(bridge.approve(2, pending.pending!.requestId, async () => 7), /no longer available|expired/i);
  const approval = bridge.approve(1, pending.pending!.requestId, async (id, firmwareVersion) => {
    assert.equal(id, "SIXDOT-DEMO");
    assert.equal(firmwareVersion, "1.0");
    return 7;
  });
  port.emit("E,1,DOT,1");
  port.emit("HELLO,1,SIXDOT-DEMO,1.0");
  assert.equal((await approval).phase, "connected");
  assert.deepEqual(port.written, ["HELLO?\n"]);
  assert.equal(bridge.deviceIdFor(1), null);
  assert.equal(bridge.deviceIdFor(2), null);
  bridge.claim(1, "tab-a");
  assert.equal(bridge.deviceIdFor(1, "tab-a"), 7);
  assert.equal(bridge.deviceIdFor(1, "tab-b"), null);
  assert.throws(() => bridge.claim(1, "tab-b"), /another tab/);
  port.emit("E,2,DOT,1");
  port.emit("E,2,DOT,1");
  port.emit("E,3,CONFIRM");
  assert.deepEqual(events, ["dot", "confirm"]);
  assert.equal(bridge.mayReceiveInput(1, "tab-a"), true);
  assert.equal(bridge.mayReceiveInput(1, "tab-b"), false);
  bridge.release(1, "tab-a");
  assert.equal(bridge.mayReceiveInput(1, "tab-a"), false);
  bridge.claim(1, "tab-b");
  assert.equal(bridge.deviceIdFor(1, "tab-b"), 7);
  port.unplug();
  assert.equal(bridge.status(1).phase, "disconnected");
  assert.equal(bridge.deviceIdFor(1, "tab-a"), null);
});

test("rejecting a peripheral request never opens the serial port", async () => {
  const { bridge, port } = fixture();
  const status = await bridge.request(1, "/dev/cu.usbserial-test");
  bridge.reject(1, status.pending!.requestId);
  assert.equal(bridge.status(1).phase, "disconnected");
  assert.deepEqual(port.written, []);
});

test("a port without sixdot firmware times out and closes without registration", async () => {
  const port = new FakePort();
  const bridge = new DeviceBridge({
    list: async () => [{ id: "usb-test", label: "USB test" }],
    open: async (_id, onLine, onClose) => { port.onLine = onLine; port.onClose = onClose; return port; },
  }, 20);
  const status = await bridge.request(1, "usb-test");
  let registered = false;
  await assert.rejects(bridge.approve(1, status.pending!.requestId, async () => { registered = true; return 9; }), /handshake timed out/);
  assert.equal(registered, false);
  assert.equal(port.closed, true);
  assert.equal(bridge.status(1).phase, "error");
});
