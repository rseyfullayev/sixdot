# Local API contract

All routes use JSON. Learning, progress, and settings routes require a signed-in learner and return HTTP 401 otherwise. Authentication uses an `HttpOnly`, `SameSite=Lax` session cookie backed by PostgreSQL; the browser sends it automatically. Input validation errors return HTTP 400. Missing resources return 404; completed or already solved exercises return 409. Server errors return a generic HTTP 500 response. Muse provider errors return 503 without exposing credentials or prompts.

| Route | Request | Response |
| --- | --- | --- |
| `GET /health` | None | `{ "status": "ok" }` (process only) |
| `GET /api/health` | None | `{ "status": "ok", "database": "connected" }` |
| `POST /api/auth/register` | `{ "name": string, "email": string, "password": string }` | New learner and session cookie; password minimum 10 characters |
| `POST /api/auth/login` | `{ "email": string, "password": string }` | Learner and session cookie |
| `POST /api/auth/logout` | None | Deletes the current session and clears its cookie |
| `GET /api/auth/me` | None | Current learner, or 401 |
| `GET /api/lessons` | None | Array of lessons with `lesson_id`, `title`, `description`, `sequence_number`, `character_count`, `completed` |
| `GET /api/lessons/:id` | None | Lesson and its `characters` with letters and Braille masks |
| `POST /api/sessions` | `{ "lessonId": number }` | New `session_id` and `started_at` for the signed-in learner |
| `POST /api/sessions/:id/next` | None | `{ "completed": boolean, "exercise"?: { "exercise_id", "letter", "braille_mask", "sequence_number", "predicted_recall", "exercise_type" } }` |
| `POST /api/exercises/:id/attempts` | `{ "mask": 0..63, "hintUsed": boolean, "responseTimeMs": number }` | Correctness, expected mask, feedback, updated half-life |
| `POST /api/exercises/:id/hint` | None | `{ "hint", "practiceTip", "model", "usage"? }` |
| `GET /api/progress` | None | The learner's knowledge rows with counts, half-life, and predicted recall |
| `GET /api/overview` | None | Today's correct/total attempts, daily goal, and completed lesson count |
| `GET /api/settings` | None | Saved audio setting, daily goal, and available device records |
| `PUT /api/settings` | `{ "audioEnabled": boolean, "dailyGoal": 1..30 }` | Saved preferences |

The current `next` endpoint returns the same exercise after an incorrect attempt so the learner can retry. A correct attempt moves to the next uncompleted character; finishing every character marks the session complete. The `braille_mask` bit positions 0 to 5 represent dots 1 to 6.
