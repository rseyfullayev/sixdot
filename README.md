# sixdots: learn Braille by touch

sixdots is a local web application for practicing English uncontracted six-dot Braille. A learner chooses a lesson, enters dots with virtual controls or an approved USB Nano, hears the target letter, receives immediate feedback, and can request a personalized Muse Glimmer hint. Attempts and adaptive knowledge state are stored in PostgreSQL. A classic Arduino Nano can provide USB input after explicit approval in Settings; the virtual input remains available.

This project addresses **A1: Education & Learning** in the Student Hackathon 2026 technical brief. The current demo covers letters A through J in two lessons. It is a learning prototype, not a validated accessibility or educational outcome study.

## Table of contents

- [Requirements](#requirements)
- [Run locally](#run-locally)
- [Pages and accounts](#pages-and-accounts)
- [Language](#language)
- [Voice guide](#voice-guide)
- [USB Braille device](#usb-braille-device)
- [Verify](#verify)
- [Architecture](#architecture)
- [Model Usage](#model-usage)
- [Demo limitations](#demo-limitations)

## Requirements

- Node.js 22 or newer, npm, PostgreSQL 17 or compatible
- A local PostgreSQL database and `DATABASE_URL` in `.env`
- An OpenRouter API key in `.env` for Muse Glimmer hints and the voice guide; core lessons work without it

## Run locally

```sh
npm ci
npm --prefix web ci
cp .env.example .env
# Edit DATABASE_URL and OPENROUTER_API_KEY in .env.
npm run db:migrate
npm run db:seed
npm run dev
```

In a second terminal:

```sh
npm run web:dev
```

Open **http://127.0.0.1:5173/**. The API runs at `http://localhost:3000`; Vite proxies `/api` requests to it. This repository's ignored `.local/pgdata` is an isolated PostgreSQL cluster on port 5433 for the current machine. To restart it after reboot:

To open the app from another device on the same local network, keep both servers running and visit `http://<this Mac's LAN IP>:5173/` on that device. Start the frontend with `npm run web:dev`; Vite is configured to listen on the LAN. On this Mac, `ifconfig en0` shows the current Wi-Fi address after `inet`. The address may change when the network changes. If another device still cannot connect while the LAN URL works on the Mac, check macOS firewall permissions and whether the Wi-Fi network isolates devices from each other.

```sh
/Library/PostgreSQL/17/bin/pg_ctl -D .local/pgdata -o '-h 127.0.0.1 -p 5433' -l .local/postgres.log start
```

On another machine, create a database using its own PostgreSQL installation and update `DATABASE_URL`. Do not commit `.env`, `.local`, or learner records.

## Pages and accounts

The public landing, login, and registration pages are `/`, `/login`, and `/register`. Registration creates a local learner account. After signing in, the separate learning layout provides `/dashboard`, `/walkthrough`, `/lessons`, `/lessons/:id`, `/practice`, `/progress`, and `/settings`. Opening a learning route while signed out redirects to login and returns to that route after sign-in. Logout ends the database-backed browser session. Lessons and attempts are saved to PostgreSQL; progress and preferences persist across sign-ins.

Settings support spoken guidance and a daily correct-answer goal. The device section shows the working virtual six-button device and lets learners test and clear its dot inputs. The USB panel discovers serial ports, asks for explicit peripheral approval, waits for a versioned Nano handshake, and shows the connected device with a microprocessor icon.

## Language

Use the **TR / EN** switch in the public header or learning navigation to change the interface language. The choice is saved in this browser and remains after a reload. Navigation, lesson instructions, feedback, and screen reader labels change immediately; browser speech synthesis uses `tr-TR` or `en-US`. Muse Glimmer hints are requested in the selected language.

The current curriculum still teaches **English uncontracted six-dot Braille, letters A–J** in both interface languages. Switching to Turkish does not change the Braille alphabet, lesson content, or stored progress.

## USB Braille device

Connect a classic Arduino Nano by USB to the Mac running the local Node API, then open Settings on that same Mac at localhost. Select a discovered USB port, request a connection, and approve the displayed peripheral. The server opens the port only after approval and waits for the Nano to identify itself. A connected Nano can toggle dots and, if wired, activate Confirm and Clear through the same lesson controls as the virtual device. Only one browser tab receives physical input. See [USB device design and firmware setup](docs/device-usb.md). Safari uses a normal server event stream; it does not need Web Serial.

The supplied firmware sketch has disabled pin placeholders until the real button wiring is known. A discovered serial port or visible device icon does not mean the Nano firmware has passed the handshake. USB device control is local to the Mac; Bluetooth is outside this design.

## Voice guide

On **every page, including the landing page**, press **Ctrl+Shift+M** to start recording, say a short command, then press **Ctrl+Shift+M** again to stop. A small shortcut reminder opens the guide for typed commands and playback controls. You can also Tab to the **Start microphone recording** button and press Enter or Space. The transcript is editable; type a command and press **Follow command**. Try “Open lessons,” “Open lesson two,” “Go to the next letter,” “Toggle dot three,” “Show my progress,” or “Dersleri aç.” The guide can open any available page or lesson and, within a lesson, start, advance, check, clear, repeat, ask for a hint, or toggle a dot. Replies are visible as text and have replay, pause, stop, and volume controls. A protected destination prompts sign-in before opening it.

Audio is recorded in the browser and sent to the local Node API. OpenRouter Whisper Large V3 Turbo transcribes WebM/Opus and Ogg recordings; MAI Transcribe 2.5 handles M4A and other supported formats. Muse Glimmer selects a validated intent, and MAI Voice 2.1 Flash speaks the server-derived reply. The API key stays on the server. Raw recordings and transcripts are not stored in PostgreSQL or application logs. If model speech fails, browser speech synthesis reads the visible reply. If transcription is unavailable, typed commands remain possible. Microphone access works on `localhost`; the plain HTTP LAN address above requires HTTPS for microphone permission on other devices. [Voice model research](docs/research/voice_models.md) explains the model selection.

## Verify

```sh
npm run typecheck
npm test
npm run lint
npm run web:build
npm run test:ui # with the API, web server, and PostgreSQL running
npm run test:voice # optional live WebM check; needs .env, ffmpeg, and local servers
```

The UI supports mouse, touch, and keys 1 through 6 for the Braille cell; Enter checks the pattern. Lesson speech uses browser speech synthesis, can be muted, and has visible text equivalents. The learner can repeat a prompt. The lesson flow remains usable when Muse credentials or internet access are unavailable, although AI hints then report an error.

## Architecture

The [E-R diagram](docs/architecture/er_diagram.md) and [sequence diagram](docs/architecture/seq_diagram.md) are the architecture reference. PostgreSQL tables follow the E-R entities. The server validates HTTP input, records sessions/exercises/attempts, and updates a half-life recall estimate. The frontend uses React and shadcn/ui with Hallmark Bloom tokens. The [API contract](docs/api.md) lists routes and payloads. `web/src/lib/device.ts` provides virtual mask operations; the Node USB bridge validates Nano input and the lesson applies it. See [USB device design](docs/device-usb.md) and [architecture notes](docs/architecture/README.md).

## Model Usage

**Muse Glimmer** (default model `meta/muse-glimmer-30b`) powers the optional personalized Braille coach and the voice guide's structured command classification. The server calls the reusable OpenRouter integration in `src/services/ai`, originally provided in `../hackathon_agent`, with a strict Zod structured-output schema. For hints, it receives the target letter, correct dot numbers, and latest submitted mask. For voice commands, it receives the transcript, current route, allowed actions, and the lesson catalog read from PostgreSQL. Application code validates the model's intent, derives the route, and dispatches lesson actions through the same UI handlers as the buttons. The model does not decide answer correctness or write to the database. Set `OPENROUTER_API_KEY` to enable AI features. No API key is sent to the browser.

The adaptive exercise order uses a local half-life heuristic, not an AI model. No new model was trained. The device and screenshots are interface assets; no Muse Image output is included yet.

## Demo limitations

- Only A to J English six-dot letters are seeded; no contractions, numbers, or Turkish Braille alphabet lessons.
- The heuristic is not validated against learner outcomes.
- Browser speech voices vary by operating system.
- The virtual device is functional. The USB bridge and approval UI are implemented; physical Nano input needs the real pin map, flashed firmware, and a hardware test. Bluetooth is not planned.
- OpenRouter access needs a team-supplied key and available credits.

The project is licensed under [MIT](LICENSE).
