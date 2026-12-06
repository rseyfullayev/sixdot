# Architecture draft

The E-R and sequence diagrams in this directory define the implemented data model and learning flow. The virtual six-button device remains the fallback. A classic Nano USB bridge now supplies validated physical button events after explicit approval.

## Local-only setup

- Run the application and all supporting services locally. Do not plan server or cloud deployment.
- Use PostgreSQL 17 for persistence. This repository has an isolated local demo cluster in ignored `.local/pgdata` on port 5433, separate from the user's existing password-protected server on port 5432.
- Keep Braille mask and recall calculations in `src/learning.ts`; keep SQL in the endpoint workflows that use it.
- Run all SQL migrations in `db/` and seed the virtual device, two lessons, and ten English six-dot Braille letters with `npm run db:migrate` and `npm run db:seed`.

## Product scope

The current local sixdot demo supports learner accounts, English uncontracted six-dot Braille letters A through J, two lessons, spoken prompts, virtual button input, attempts, progress, saved preferences, and optional Muse Glimmer hints. The HLR-inspired half-life is an adaptive scheduling heuristic, not a clinically validated learning model. The classic Nano uses the versioned sixdot/1 USB serial protocol; physical pins await the team's wiring map.

## Boundaries

- `src/http.ts`: shared JSON responses and bounded request-body reading.
- `src/api.ts`: API entry point, authentication, health check, and error mapping.
- `src/learning-api.ts`: authenticated learning routes, validation, and database workflows.
- `src/learning.ts`: pure recall and mask rules used by the learning workflows.
- `src/voice-api.ts`: voice HTTP workflows and lesson context lookup.
- `src/voice-navigation.ts`: validated voice intent and route resolution.
- `src/braille-coach.ts`: Braille hint prompt, output schema, and empty-response fallback.
- `src/auth.ts`: password hashing and database-backed browser sessions.
- `src/db.ts` and `db/`: PostgreSQL connection and schema.
- `src/services/ai/`: the reusable server-side Muse integration from `../hackathon_agent`.
- `src/device-api.ts`, `src/device-bridge.ts`, `src/device-protocol.ts`, and `src/device-serial.ts`: USB routes, approval and connection state, protocol parsing, and serial adapter.
- `web/src/lib/device.ts`: virtual mask operations shared by on-screen, keyboard, voice, and USB input.
- `web/src/pages/`: route pages split by screen, with shared data and loading helpers.
- `web/src/`: React application with separate public and authenticated layouts, using shadcn/ui and Hallmark Bloom tokens.

No cloud services are required except the optional OpenRouter call for Muse Glimmer hints. An API key is supplied by the team, never committed.

The USB bridge is divided between a bounded sixdot/1 parser, a stateful approval and connection manager, a Node serial adapter, and authenticated localhost HTTP/event-stream routes. The React device provider feeds the active lesson controller. See [USB feature design](../device-usb.md).
