import { randomUUID } from "node:crypto";
import { parseDeviceLine, type DeviceInput } from "./device-protocol.js";

export type PortChoice = { id: string; label: string };
export interface PortConnection { write(value: string): void; close(): Promise<void> }
export interface PortAdapter {
  list(): Promise<PortChoice[]>;
  open(id: string, onLine: (line: string) => void, onClose: () => void): Promise<PortConnection>;
}
export type DevicePhase = "disconnected" | "waiting_approval" | "waiting_device" | "connected" | "error" | "in_use";
export type DeviceStatus = {
  phase: DevicePhase;
  message: string;
  pending: { requestId: string; label: string; expiresAt: number } | null;
  device: { id: string; firmwareVersion: string; label: string } | null;
};
export type BridgeEvent = { kind: "status"; status: DeviceStatus } | { kind: "input"; input: DeviceInput; connectionId: string };

export class DeviceBridge {
  private phase: DevicePhase = "disconnected";
  private message = "";
  private pending: { requestId: string; id: string; label: string; owner: number; expiresAt: number } | null = null;
  private device: DeviceStatus["device"] = null;
  private owner: number | null = null;
  private databaseId: number | null = null;
  private connection: PortConnection | null = null;
  private connectionId = "";
  private lastSequence: number | null = null;
  private activeClient: string | null = null;
  private listeners = new Set<(event: BridgeEvent) => void>();
  private opening = false;

  constructor(private readonly adapter: PortAdapter, private readonly handshakeTimeoutMs = 5_000) {}

  private expirePending() {
    if (!this.pending || this.pending.expiresAt >= Date.now()) return;
    this.pending = null; this.owner = null;
    this.setPhase("disconnected", "Connection request expired. Scan again.");
  }

  status(userId: number): DeviceStatus {
    this.expirePending();
    if (this.owner !== null && this.owner !== userId) return { phase: "in_use", message: "A device is in use by another learner.", pending: null, device: null };
    return {
      phase: this.phase, message: this.message,
      pending: this.pending ? { requestId: this.pending.requestId, label: this.pending.label, expiresAt: this.pending.expiresAt } : null,
      device: this.device,
    };
  }

  subscribe(listener: (event: BridgeEvent) => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private announce(event: BridgeEvent) { for (const listener of this.listeners) listener(event); }
  private setPhase(phase: DevicePhase, message = "") {
    this.phase = phase; this.message = message;
    // The HTTP layer filters status by learner before sending it.
    this.announce({ kind: "status", status: this.status(this.owner ?? -1) });
  }

  async listPorts(): Promise<PortChoice[]> { return this.adapter.list(); }

  async request(userId: number, id: string) {
    this.expirePending();
    if (this.opening || this.pending || this.owner !== null) throw new Error("A device is already in use.");
    const choice = (await this.listPorts()).find(port => port.id === id);
    if (!choice) throw new Error("Select an available USB serial device.");
    if (this.opening || this.pending || this.owner !== null) throw new Error("A device is already in use.");
    this.owner = userId;
    this.pending = { requestId: randomUUID(), id, label: choice.label, owner: userId, expiresAt: Date.now() + 60_000 };
    this.setPhase("waiting_approval", "Approve this USB device to connect.");
    return this.status(userId);
  }

  reject(userId: number, requestId: string) {
    this.expirePending();
    if (!this.pending || this.pending.owner !== userId || this.pending.requestId !== requestId) throw new Error("Connection request is no longer available.");
    this.pending = null; this.owner = null;
    this.setPhase("disconnected", "Connection request cancelled.");
  }

  async approve(userId: number, requestId: string, register: (id: string, firmwareVersion: string) => Promise<number>) {
    this.expirePending();
    const pending = this.pending;
    if (!pending || pending.owner !== userId || pending.requestId !== requestId) throw new Error("Connection request expired. Scan again.");
    if (this.opening) throw new Error("Connection is already in progress.");
    this.opening = true; this.pending = null;
    this.setPhase("waiting_device", "Waiting for the Nano to identify itself…");
    let resolveHello!: (hello: { id: string; firmwareVersion: string }) => void;
    let rejectHello!: (error: Error) => void;
    const hello = new Promise<{ id: string; firmwareVersion: string }>((resolve, reject) => { resolveHello = resolve; rejectHello = reject; });
    // An open failure can race an early close, before approval reaches await hello.
    void hello.catch(() => {});
    // A late event from a closed connection must never act on a later one.
    const generation = randomUUID();
    this.connectionId = generation;
    this.lastSequence = null;
    const timeout = setTimeout(() => rejectHello(new Error("Nano handshake timed out. Check its firmware and USB cable.")), this.handshakeTimeoutMs);
    try {
      this.connection = await this.adapter.open(pending.id, line => {
        if (this.connectionId !== generation) return;
        const parsed = parseDeviceLine(line);
        if (!parsed) return;
        if (parsed.type === "hello") {
          if (this.device && parsed.deviceId !== this.device.id) {
            void this.disconnect(userId);
            return;
          }
          this.lastSequence = null;
          resolveHello({ id: parsed.deviceId, firmwareVersion: parsed.firmwareVersion });
          return;
        }
        if (this.phase !== "connected" || this.lastSequence === parsed.sequence) return;
        this.lastSequence = parsed.sequence;
        this.announce({ kind: "input", input: parsed, connectionId: generation });
      }, () => {
        if (this.connectionId !== generation) return;
        rejectHello(new Error("USB device disconnected before approval completed."));
        this.connectionId = "";
        this.connection = null; this.databaseId = null; this.device = null; this.activeClient = null; this.owner = null;
        this.setPhase("disconnected", "USB device disconnected. Virtual controls remain available.");
      });
      this.connection.write("HELLO?\n");
      const identified = await hello;
      if (this.connectionId !== generation || !this.connection) throw new Error("USB device disconnected during handshake.");
      const databaseId = await register(identified.id, identified.firmwareVersion);
      if (this.connectionId !== generation || !this.connection) throw new Error("USB device disconnected during registration.");
      this.databaseId = databaseId;
      this.device = { id: identified.id, firmwareVersion: identified.firmwareVersion, label: pending.label };
      this.setPhase("connected", "USB device connected.");
      return this.status(userId);
    } catch (cause) {
      this.connectionId = "";
      await this.connection?.close().catch(() => {});
      this.connection = null; this.databaseId = null; this.device = null; this.activeClient = null; this.owner = null;
      this.setPhase("error", cause instanceof Error ? cause.message : "Could not connect to USB device.");
      throw cause;
    } finally { clearTimeout(timeout); this.opening = false; }
  }

  async disconnect(userId: number) {
    if (this.owner !== userId) throw new Error("This device is not assigned to your session.");
    this.connectionId = "";
    const connection = this.connection;
    this.connection = null; this.pending = null; this.device = null; this.databaseId = null;
    this.owner = null; this.activeClient = null;
    await connection?.close().catch(() => {});
    this.setPhase("disconnected", "USB device disconnected.");
  }

  claim(userId: number, clientId: string) {
    if (this.owner !== userId || this.phase !== "connected") throw new Error("Connect your USB device first.");
    if (this.activeClient && this.activeClient !== clientId) throw new Error("This device is active in another tab.");
    this.activeClient = clientId;
  }
  release(userId: number, clientId: string) {
    if (this.owner !== userId || this.activeClient !== clientId) return;
    this.activeClient = null;
    this.setPhase(this.phase, this.message);
  }
  mayReceiveInput(userId: number, clientId: string) { return this.owner === userId && this.activeClient === clientId; }
  deviceIdFor(userId: number, clientId?: string) {
    return this.owner === userId && this.phase === "connected" && clientId && this.activeClient === clientId ? this.databaseId : null;
  }
}
