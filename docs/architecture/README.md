# Architecture draft

The E-R and sequence diagrams in this directory define the implemented data model and learning flow. The virtual six-button device replaces the unavailable ESP32 transport while preserving the same application boundary.

## Local-only setup

- Run the application and all supporting services locally. Do not plan server or cloud deployment.
- Use PostgreSQL 17 for persistence. This repository has an isolated local demo cluster in ignored `.local/pgdata` on port 5433, separate from the user's existing password-protected server on port 5432.
- Keep database access behind a repository boundary so connection details do not leak into domain logic.
- Run all SQL migrations in `db/` and seed the virtual device, two lessons, and ten English six-dot Braille letters with `npm run db:migrate` and `npm run db:seed`.

## Product scope

The current local demo supports learner accounts, English uncontracted six-dot Braille letters A through J, two lessons, spoken prompts, virtual button input, attempts, progress, saved preferences, and optional Muse Glimmer hints. The HLR-inspired half-life is an adaptive scheduling heuristic, not a clinically validated learning model. The ESP32 protocol remains unspecified.

## Boundaries

- `src/learning.ts`: pure recall and mask rules.
- `src/api.ts`: HTTP workflow and validation.
- `src/auth.ts`: password hashing and database-backed browser sessions.
- `src/db.ts` and `db/`: PostgreSQL connection and schema.
- `src/services/ai/`: the reusable server-side Muse integration from `../hackathon_agent`.
- `web/src/lib/device.ts`: a virtual input adapter; replace it with an ESP32 transport only when the protocol is specified.
- `web/src/`: React application with separate public and authenticated layouts, using shadcn/ui and Hallmark Bloom tokens.

No cloud services are required except the optional OpenRouter call for Muse Glimmer hints. An API key is supplied by the team, never committed.
