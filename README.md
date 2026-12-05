# sixdots: learn Braille by touch

sixdots is a local web application for practicing English uncontracted six-dot Braille. A learner chooses a lesson, enters dots on a virtual six-button device, hears the target letter, receives immediate feedback, and can request a personalized Muse Glimmer hint. Attempts and adaptive knowledge state are stored in PostgreSQL. The ESP32 protocol is still undefined, so no hardware connection is claimed.

This project addresses **A1: Education & Learning** in the Student Hackathon 2026 technical brief. The current demo covers letters A through J in two lessons. It is a learning prototype, not a validated accessibility or educational outcome study.

## Table of contents

- [Requirements](#requirements)
- [Run locally](#run-locally)
- [Pages and accounts](#pages-and-accounts)
- [Verify](#verify)
- [Architecture](#architecture)
- [Model Usage](#model-usage)
- [Demo limitations](#demo-limitations)

## Requirements

- Node.js 22 or newer, npm, PostgreSQL 17 or compatible
- A local PostgreSQL database and `DATABASE_URL` in `.env`
- An OpenRouter API key in `.env` for Muse Glimmer hints; core lessons work without it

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

The public landing, login, and registration pages are `/`, `/login`, and `/register`. Registration creates a local learner account. After signing in, the separate learning layout provides `/dashboard`, `/lessons`, `/lessons/:id`, `/practice`, `/progress`, and `/settings`. Opening a learning route while signed out redirects to login and returns to that route after sign-in. Logout ends the database-backed browser session. Lessons and attempts are saved to PostgreSQL; progress and preferences persist across sign-ins.

Settings support spoken guidance and a daily correct-answer goal. The device section shows the working virtual six-button device and lets learners test and clear its dot inputs. Physical ESP32 pairing awaits its communication protocol.

## Verify

```sh
npm run typecheck
npm test
npm run lint
npm run web:build
npm run test:ui # with the API, web server, and PostgreSQL running
```

The UI supports mouse, touch, and keys 1 through 6 for the Braille cell; Enter checks the pattern. Speech uses browser speech synthesis, can be muted, and has visible text equivalents. The learner can repeat a prompt. The lesson flow remains usable when Muse credentials or internet access are unavailable, although AI hints then report an error.

## Architecture

The [E-R diagram](docs/architecture/er_diagram.md) and [sequence diagram](docs/architecture/seq_diagram.md) are the architecture reference. PostgreSQL tables follow the E-R entities. The server validates HTTP input, records sessions/exercises/attempts, and updates a half-life recall estimate. The frontend uses React and shadcn/ui with Hallmark Bloom tokens. The [API contract](docs/api.md) lists routes and payloads. `web/src/lib/device.ts` defines the virtual device boundary; a future ESP32 adapter can replace it after its transport and packet formats are specified. See [architecture notes](docs/architecture/README.md).

## Model Usage

**Muse Glimmer** (default model `meta/muse-glimmer-30b`) powers the optional personalized Braille coach. The server calls the reusable OpenRouter integration in `src/services/ai`, originally provided in `../hackathon_agent`, with a strict Zod structured-output schema. It supplies the target letter, correct dot numbers, and latest submitted mask, then requests a short spoken hint and tactile practice tip. The model does not decide correctness or write to the database: those operations are deterministic and testable. Set `OPENROUTER_API_KEY` to enable this feature. No API key is sent to the browser. The model's output is generative guidance and should be checked against the displayed dot pattern.

The adaptive exercise order uses a local half-life heuristic, not an AI model. No new model was trained. The device and screenshots are interface assets; no Muse Image output is included yet.

## Demo limitations

- Only A to J English six-dot letters are seeded; no contractions, numbers, or language switching.
- The heuristic is not validated against learner outcomes.
- Browser speech voices vary by operating system.
- The virtual device is functional. Physical ESP32/BLE behavior awaits protocol specifications and hardware.
- OpenRouter access needs a team-supplied key and available credits.

The project is licensed under [MIT](LICENSE).
