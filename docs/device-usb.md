# Classic Nano USB input

## Goal

Let a signed-in learner use a classic Arduino Nano as a six-button input peripheral for the local sixdot web app in Safari. The curriculum remains English uncontracted six-dot Braille, letters A–J. The virtual buttons and keyboard remain available.

## Assumptions and decisions

- The Nano is connected by USB to the same Mac that runs the Node server. Bluetooth is outside this feature.
- Physical controls are momentary buttons wired between D2–D7 and ground with the Nano's internal pull-up resistors. D2 maps to dot 1, continuing through D7 for dot 6. Confirm and Clear are optional and disabled by default.
- The server is the only process that opens the USB serial port. Safari receives validated input over a same-origin Server-Sent Events stream. The Arduino IDE Serial Monitor must release the port first.
- A port appearing in Settings is only a candidate. Requesting it moves to waiting for approval; approving opens it; a valid HELLO message is required before the UI says Connected.
- One connected peripheral and one active browser tab are supported. No button event is queued or replayed after reconnect, because replaying a dot toggle would invert the visible state twice.
- The USB protocol, parser, and bridge are separate from learning rules. The model never interprets hardware events. The existing attempt API remains responsible for answer correctness and persistence.

## Firmware protocol: sixdot/1

The host and sketch use 115200 baud, ASCII lines terminated by LF, and a maximum accepted line length of 80 characters.

~~~text
HELLO,1,SIXDOT-DEMO,1.0
E,0,DOT,1
E,1,CONFIRM
E,2,CLEAR
~~~

The host can send HELLO? followed by LF after opening the port. Firmware replies with HELLO, including protocol version, stable device ID, and firmware version. Each debounced press emits one E line and advances a 16-bit sequence number. Only dot numbers 1–6 are accepted. Confirm follows the lesson's main action: start, check, or next according to current state. Clear resets the current dot mask. Release edges do not generate events.

The classic Nano may reset when the serial port opens. The bridge waits up to five seconds for HELLO after opening; it does not treat the open callback alone as approval. A later HELLO resets event sequence tracking. If a different device ID appears on the same connection, the bridge disconnects it.

The main sketch uses D2–D7 for dots 1–6. Wire each button between its assigned digital pin and GND, then flash firmware/nano/sixdot_nano.ino. Set CONFIRM_PIN and CLEAR_PIN if those buttons exist. Assign a distinct DEVICE_ID when more than one unit is used. Older firmware using a `SIXDOTS-` device ID remains compatible. Confirm each input with the Settings test before using a lesson. For a no-wiring serial simulation, use firmware/nano/button_test/button_test.ino instead.

## Server flow

1. GET /api/device/ports lists discovered USB serial candidates. The request must come from localhost and an authenticated learner.
2. POST /api/device/request accepts only an ID from that list and creates a 60-second pending approval. It does not open the port.
3. Settings displays the selected port and explicit Approve and Cancel buttons. POST /api/device/reject drops the request.
4. POST /api/device/approve opens the serial port, asks for HELLO, validates the protocol, and inserts or updates the DEVICE row. It reports Connected only after the handshake and database registration succeed.
5. GET /api/device/events streams status and input. POST /api/device/claim assigns input to one tab that already has an event stream. Other tabs can see status but cannot consume presses.
6. Disconnect, cable removal, or a serial error clears active input. The UI shows the state, and virtual controls keep working. The browser event stream is opened only while a device is connected.

All state-changing device requests require a local, same-origin Origin. The browser can select only discovered ports; it cannot provide arbitrary paths or raw serial commands. The event stream uses the existing session cookie and is not available to signed-out visitors. The bridge closes a device after the owning learner's event streams have all been absent for 30 seconds, and logout requests disconnection.

## Frontend and persistence

Settings now shows a microprocessor icon, USB port selector, scan, request, approval, cancellation, connected status, and disconnect. Its input test responds to both virtual and physical dot presses. The approval controls are native buttons and the status uses live text for screen readers.

The React device provider maintains the event stream and forwards validated events to the mounted lesson. A dot event toggles the same six-bit mask used by on-screen buttons. Confirm uses the existing start/check/next action, and Clear uses the existing clear action. The lesson still submits attempts through POST /api/exercises/:id/attempts and reads feedback from the server.

When a session is created while this browser tab holds the Nano input claim, its existing SESSION.device_id points to the registered device. Otherwise it points to VIRTUAL-001. The optional deviceClientId on session creation is checked against the server-side claim. This uses the existing E-R relationships; no schema migration was required. Raw button events and serial data are not stored in PostgreSQL.

## Expected behavior

- A discovered port displays as available with the microprocessor symbol, but no serial port is opened before approval.
- An approved device with the specified firmware transitions from Waiting for Nano to Connected and can operate the Settings test and active lesson.
- Unrecognized firmware, malformed lines, a busy port, or a missing cable produce an error or disconnection message without submitting an answer.
- A second browser tab cannot receive or submit the same physical press. When the stream reconnects, old presses are not replayed.
- Physical, virtual, keyboard, and voice input share the existing lesson behavior, audio prompts, visible feedback, and server-side answer checks.

## Observed results

- The protocol and bridge unit tests cover allowed and malformed lines, bounded serial framing, explicit approval before open, handshake timeout, duplicate event suppression, one-tab claim and release, cancellation, and unplugging.
- The browser smoke test covers the real authenticated port-list and event-stream endpoints, rejection of an undiscovered path, and the Settings candidate icon and request, cancel, approve, and disconnect UI states using a simulated peripheral response. Simulated dot, clear, and confirm events operate the Settings test and a live lesson attempt. The existing full virtual lesson and settings checks also pass.
- Real hardware was not opened or flashed in this verification. A USB serial candidate was visible on the Mac, but it was not assumed to be the configured Nano.

## Limitations and hardware verification still needed

- Actual pin assignments and optional Confirm/Clear wiring are unknown. The firmware skeleton cannot generate physical input until configured and flashed.
- A genuine Nano-to-Safari end-to-end test must verify firmware upload, handshake, each dot, Confirm/Clear if present, cable removal, a busy serial port, two tabs, and a full lesson.
- The interface currently does not restore an in-progress exercise after a full page reload. The USB bridge does not change that.
- USB control is limited to localhost on the Mac attached to the device. It is not a remote or cloud peripheral service.
