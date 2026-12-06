/*
  sixdot/1 classic Arduino Nano USB serial firmware.
  Wire one momentary button from each pin D2-D7 to GND:
    D2 = dot 1, D3 = dot 2, D4 = dot 3,
    D5 = dot 4, D6 = dot 5, D7 = dot 6.
  INPUT_PULLUP is enabled internally; no external resistors are needed.
*/
#include <string.h>

const int8_t DOT_PINS[6] = { 2, 3, 4, 5, 6, 7 };
const int8_t CONFIRM_PIN = -1;
const int8_t CLEAR_PIN = -1;
const char DEVICE_ID[] = "SIXDOT-DEMO"; // Replace if more than one device is used.
const char FIRMWARE_VERSION[] = "1.0";
const unsigned long DEBOUNCE_MS = 30;

struct Button {
  int8_t pin;
  bool stable;
  bool lastRead;
  unsigned long changedAt;
};
Button dots[6];
Button confirmButton;
Button clearButton;
uint16_t sequenceNumber = 0;
char incoming[16];
uint8_t incomingLength = 0;

void setupButton(Button &button, int8_t pin) {
  button.pin = pin;
  button.stable = HIGH;
  button.lastRead = HIGH;
  button.changedAt = 0;
  if (pin >= 0) pinMode(pin, INPUT_PULLUP);
}

void hello() {
  Serial.print("HELLO,1,");
  Serial.print(DEVICE_ID);
  Serial.print(",");
  Serial.println(FIRMWARE_VERSION);
}

void emitEvent(const char *name, int8_t dot = -1) {
  Serial.print("E,");
  Serial.print(sequenceNumber++);
  Serial.print(",");
  Serial.print(name);
  if (dot >= 0) {
    Serial.print(",");
    Serial.print(dot);
  }
  Serial.println();
}

bool pressed(Button &button) {
  if (button.pin < 0) return false;
  const bool reading = digitalRead(button.pin);
  const unsigned long now = millis();
  if (reading != button.lastRead) {
    button.lastRead = reading;
    button.changedAt = now;
  }
  if (now - button.changedAt < DEBOUNCE_MS || reading == button.stable) return false;
  button.stable = reading;
  return reading == LOW;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 6; i++) setupButton(dots[i], DOT_PINS[i]);
  setupButton(confirmButton, CONFIRM_PIN);
  setupButton(clearButton, CLEAR_PIN);
  hello();
}

void loop() {
  for (int i = 0; i < 6; i++) if (pressed(dots[i])) emitEvent("DOT", i + 1);
  if (pressed(confirmButton)) emitEvent("CONFIRM");
  if (pressed(clearButton)) emitEvent("CLEAR");
  while (Serial.available()) {
    const char value = Serial.read();
    if (value == '\n') {
      incoming[incomingLength] = '\0';
      if (strcmp(incoming, "HELLO?") == 0) hello();
      incomingLength = 0;
    } else if (value != '\r') {
      if (incomingLength < sizeof(incoming) - 1) incoming[incomingLength++] = value;
      else incomingLength = 0;
    }
  }
}
