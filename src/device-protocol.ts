export type DeviceInput = { type: "dot"; dot: number; sequence: number } | { type: "confirm" | "clear"; sequence: number };
export type DeviceMessage = { type: "hello"; deviceId: string; firmwareVersion: string } | DeviceInput;

export class DeviceLineFramer {
  private line = "";
  private overflow = false;
  constructor(private readonly emit: (line: string) => void) {}
  push(bytes: Buffer) {
    for (const byte of bytes) {
      if (byte === 10) {
        if (!this.overflow) this.emit(this.line);
        this.line = ""; this.overflow = false;
      } else if (byte !== 13 && !this.overflow) {
        if (this.line.length < 80) this.line += String.fromCharCode(byte);
        else this.overflow = true;
      }
    }
  }
}

/** sixdots/1: newline-terminated ASCII, at most 80 bytes per line. */
export function parseDeviceLine(line: string): DeviceMessage | null {
  const value = line.trim();
  if (!value || value.length > 80) return null;
  const parts = value.split(",");
  if (parts[0] === "HELLO" && parts.length === 4 && parts[1] === "1" && /^SIXDOTS-[A-Z0-9-]{1,24}$/.test(parts[2]!) && /^[0-9]+(?:\.[0-9]+){0,2}$/.test(parts[3]!)) {
    return { type: "hello", deviceId: parts[2]!, firmwareVersion: parts[3]! };
  }
  if (parts[0] !== "E" || parts.length < 3 || !/^(?:0|[1-9][0-9]{0,4})$/.test(parts[1]!) || Number(parts[1]) > 65535) return null;
  const sequence = Number(parts[1]);
  if (parts[2] === "DOT" && parts.length === 4 && /^[1-6]$/.test(parts[3]!)) return { type: "dot", dot: Number(parts[3]), sequence };
  if (parts[2] === "CONFIRM" && parts.length === 3) return { type: "confirm", sequence };
  if (parts[2] === "CLEAR" && parts.length === 3) return { type: "clear", sequence };
  return null;
}
