import { useEffect, useState } from "react";
import { Cpu, RotateCcw, Usb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import type { Settings } from "@/lib/api";
import { dotNumbers, virtualBrailleDevice } from "@/lib/device";
import { useDevice } from "@/lib/device-context";
import { useLanguage } from "@/lib/language-context";

export function DeviceSettingsPanel({ devices }: { devices: Settings["devices"] }) {
  const { t } = useLanguage();
  const device = useDevice();
  const { refreshPorts, onInput } = device;
  const [testMask, setTestMask] = useState(0);
  const [selectedPort, setSelectedPort] = useState("");
  const [deviceBusy, setDeviceBusy] = useState(false);

  useEffect(() => {
    void refreshPorts();
  }, [refreshPorts]);

  useEffect(
    () => onInput((input) => {
      if (input.type === "dot") {
        setTestMask((value) => virtualBrailleDevice.toggle(value, input.dot));
      } else if (input.type === "clear") {
        setTestMask(0);
      }
    }),
    [onInput],
  );

  async function runDeviceAction(action: () => Promise<void>) {
    setDeviceBusy(true);
    try {
      await action();
    } finally {
      setDeviceBusy(false);
    }
  }

  return (
    <section className="device-management">
      <h2>
        <Cpu size={22} aria-hidden="true" /> {t("Input device")}
      </h2>
      <div className="usb-device-panel" aria-live="polite">
        <div className="usb-device-heading">
          <Cpu size={28} aria-hidden="true" />
          <div>
            <strong>{t("USB Braille device")}</strong>
            <small>
              {t(
                device.status.phase === "connected"
                  ? "Connected"
                  : device.status.phase === "waiting_approval"
                    ? "Waiting for approval"
                    : device.status.phase === "waiting_device"
                      ? "Waiting for Nano"
                      : device.status.phase === "in_use"
                        ? "In use"
                        : "Not connected",
              )}
            </small>
          </div>
        </div>
        {device.status.message && (
          <p role="status">{t(device.status.message)}</p>
        )}
        {device.status.device && (
          <p>
            {device.status.device.id} · {t("Firmware")}{" "}
            {device.status.device.firmwareVersion}
          </p>
        )}
        {device.status.phase === "waiting_approval" &&
          device.status.pending && (
            <div
              className="usb-approval"
              role="group"
              aria-label={t("Approve USB peripheral")}
            >
              <strong>{t("Approve USB peripheral")}</strong>
              <p>{device.status.pending.label}</p>
              <p>
                {t(
                  "Only approve the Nano you connected. The local server will open its USB serial port after approval.",
                )}
              </p>
              <div className="usb-actions">
                <Button
                  type="button"
                  disabled={deviceBusy}
                  onClick={() =>
                    void runDeviceAction(device.approveConnection)
                  }
                >
                  {t("Approve and connect")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={deviceBusy}
                  onClick={() =>
                    void runDeviceAction(device.rejectConnection)
                  }
                >
                  {t("Cancel request")}
                </Button>
              </div>
            </div>
          )}
        {device.status.phase === "waiting_device" && (
          <p role="status">{t("Waiting for the Nano handshake…")}</p>
        )}
        {device.status.phase === "connected" ? (
          <Button
            type="button"
            variant="outline"
            disabled={deviceBusy}
            onClick={() => void runDeviceAction(device.disconnect)}
          >
            {t("Disconnect USB device")}
          </Button>
        ) : (
          device.status.phase !== "waiting_approval" &&
          device.status.phase !== "waiting_device" && (
            <div className="usb-connect">
              <Label htmlFor="usb-port">
                {t("Available USB serial ports")}
              </Label>
              <select
                id="usb-port"
                value={selectedPort || device.ports[0]?.id || ""}
                onChange={(event) => setSelectedPort(event.target.value)}
                disabled={!device.ports.length || deviceBusy}
              >
                {!device.ports.length && (
                  <option value="">
                    {t("No USB serial device found")}
                  </option>
                )}
                {device.ports.map((port) => (
                  <option key={port.id} value={port.id}>
                    {port.label}
                  </option>
                ))}
              </select>
              {device.ports.length > 0 && (
                <p className="usb-available">
                  <Cpu size={16} aria-hidden="true" />
                  {t("USB peripheral available")}
                </p>
              )}
              <div className="usb-actions">
                <Button
                  type="button"
                  variant="outline"
                  disabled={deviceBusy}
                  onClick={() => void runDeviceAction(device.refreshPorts)}
                >
                  <Usb size={17} aria-hidden="true" />
                  {t("Scan USB ports")}
                </Button>
                <Button
                  type="button"
                  disabled={
                    deviceBusy ||
                    !device.ports.length ||
                    device.status.phase === "in_use"
                  }
                  onClick={() =>
                    void runDeviceAction(() =>
                      device.requestConnection(
                        selectedPort || device.ports[0]!.id,
                      ),
                    )
                  }
                >
                  {t("Request connection")}
                </Button>
              </div>
            </div>
          )
        )}
        {device.error && (
          <p className="error-message" role="alert">
            {t(device.error)}
          </p>
        )}
        {device.claimError && (
          <p className="error-message" role="alert">
            {t(device.claimError)}
          </p>
        )}
      </div>
      {devices.map((device) => (
        <div className="device-line" key={device.device_id}>
          <div>
            <strong>
              {device.serial_number.startsWith("VIRTUAL")
                ? t("Virtual Braille device")
                : device.serial_number}
            </strong>
            <small>{device.firmware_version}</small>
          </div>
          <span>
            {t(
              device.serial_number.startsWith("VIRTUAL")
                ? "Available"
                : "Saved device",
            )}
          </span>
        </div>
      ))}
      <div
        className="device-test"
        aria-label={t("Test six-button device")}
      >
        <strong>{t("Test your input")}</strong>
        <p>
          {t(
            "Press the dots below or on your connected Nano to check input before a lesson.",
          )}
        </p>
        <div
          className="device-test-grid"
          role="group"
          aria-label={t("Test Braille dots")}
        >
          {[1, 4, 2, 5, 3, 6].map((dot) => (
            <button
              type="button"
              key={dot}
              aria-label={t("Test dot {dot}", { dot })}
              aria-pressed={Boolean(testMask & (1 << (dot - 1)))}
              className={testMask & (1 << (dot - 1)) ? "is-raised" : ""}
              onClick={() =>
                setTestMask((value) =>
                  virtualBrailleDevice.toggle(value, dot),
                )
              }
            >
              {dot}
            </button>
          ))}
        </div>
        <div className="device-test-result" role="status">
          {testMask
            ? t("Raised dots: {dots}", {
                dots: dotNumbers(testMask).join(", "),
              })
            : t("No dots raised")}
        </div>
        <Button
          variant="outline"
          type="button"
          onClick={() => setTestMask(virtualBrailleDevice.clear())}
        >
          {t("Clear test")}
        </Button>
      </div>
      <div className="device-note">
        <RotateCcw size={17} aria-hidden="true" />{" "}
        {t(
          "You can use keyboard keys 1 to 6 as an alternative input in lessons.",
        )}
      </div>
    </section>
  );
}
