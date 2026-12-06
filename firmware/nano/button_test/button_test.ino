/*
  Arduino Nano USB protocol simulator. No buttons or wiring required.

  Upload this sketch, close Arduino IDE's Serial Monitor, then approve the
  Nano in sixdot Settings. The Node bridge sends HELLO? after opening the
  port. This sketch replies with HELLO and sends a DOT 2 event every 2 seconds.
*/

#include <string.h>

const char DEVICE_ID[] = "SIXDOT-DEMO";
// The bridge accepts a numeric version such as 1.0.
const char FIRMWARE_VERSION[] = "1.0";
const unsigned long EVENT_INTERVAL_MS = 2000;

char incoming[16];
uint8_t incomingLength = 0;
uint16_t sequenceNumber = 0;
unsigned long nextEventAt = 0;
bool streaming = false;

void sendHello() {
  Serial.print("HELLO,1,");
  Serial.print(DEVICE_ID);
  Serial.print(',');
  Serial.println(FIRMWARE_VERSION);
}

void sendDotTwo() {
  Serial.print("E,");
  Serial.print(sequenceNumber++);
  Serial.println(",DOT,2");
}

void setup() {
  Serial.begin(115200);
  sendHello();
  // Start independently of HELLO?: opening a classic Nano serial port can
  // reset it, so the host's first command may arrive during the bootloader.
  streaming = true;
  nextEventAt = millis() + EVENT_INTERVAL_MS;
}

void loop() {
  while (Serial.available()) {
    const char value = Serial.read();
    if (value == '\n') {
      incoming[incomingLength] = '\0';
      if (strcmp(incoming, "HELLO?") == 0) {
        sendHello();
      }
      incomingLength = 0;
    } else if (value != '\r') {
      if (incomingLength < sizeof(incoming) - 1) incoming[incomingLength++] = value;
      else incomingLength = 0;
    }
  }

  if (streaming && (long)(millis() - nextEventAt) >= 0) {
    sendDotTwo();
    nextEventAt += EVENT_INTERVAL_MS;
  }
}
