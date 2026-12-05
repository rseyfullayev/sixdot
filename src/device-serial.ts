import { SerialPort } from "serialport";
import type { PortAdapter, PortChoice, PortConnection } from "./device-bridge.js";
import { DeviceLineFramer } from "./device-protocol.js";

function isUsbPort(port: { path: string; vendorId?: string }) {
  return Boolean(port.vendorId) || /(?:usbserial|usbmodem|wchusbserial|ttyUSB|ttyACM)/i.test(port.path);
}

export const serialAdapter: PortAdapter = {
  async list(): Promise<PortChoice[]> {
    const ports = await SerialPort.list();
    return ports.filter(isUsbPort).map(port => ({
      id: port.path,
      label: port.manufacturer ? `${port.manufacturer} (${port.path})` : port.path,
    }));
  },
  async open(id: string, onLine: (line: string) => void, onClose: () => void): Promise<PortConnection> {
    const port = new SerialPort({ path: id, baudRate: 115200, autoOpen: false });
    const framer = new DeviceLineFramer(onLine);
    port.on("data", (chunk: Buffer) => framer.push(chunk));
    port.on("close", onClose);
    port.on("error", () => { onClose(); if (port.isOpen) port.close(() => {}); });
    await new Promise<void>((resolve, reject) => port.open(error => error ? reject(error) : resolve()));
    return {
      write(value) { port.write(value); },
      close: () => new Promise<void>((resolve) => {
        if (!port.isOpen) { resolve(); return; }
        port.close(() => resolve());
      }),
    };
  },
};
