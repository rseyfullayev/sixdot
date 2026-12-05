# Local voice guide

## Goal

Let a visitor or signed-in learner speak or type a Turkish or English command from any page, then navigate to any available page or lesson or operate the current lesson. Show every reply as text and provide speech playback. The curriculum remains English uncontracted six-dot Braille.

## Design and assumptions

- The app and PostgreSQL run locally. The server calls Muse Glimmer for command classification, Whisper Large V3 Turbo for WebM/Opus and Ogg transcription, MAI Transcribe 2.5 for supported M4A, WAV, and MP3, and MAI Voice 2.1 Flash for spoken replies through OpenRouter. Keys remain server-side.
- The guide is mounted once above the route tree. Its small shortcut reminder is visible on public and signed-in pages. Ctrl+Shift+M starts or stops microphone recording; clicking the reminder opens a panel for typed commands and playback controls. The shortcut uses Control on macOS as well.
- Browser microphone input needs permission and localhost or HTTPS. Recording stops after 15 seconds; the upload limit is 2 MB. Typed commands use the same interpreter without needing microphone access.
- The server sends the current route, signed-in state, allowed destinations and actions, and the live lesson catalog to Muse Glimmer. It validates the returned structured intent against that catalog and derives the route and reply itself. A named lesson can be resolved from its number, title, or letter without hard-coded lesson routes in the prompt.
- A route command navigates through React Router. Protected routes retain the requested path through sign-in. A lesson command goes through the active lesson component's existing handlers for start, next, check, clear, repeat, hint, or toggling dots 1–6. Those handlers still enforce the same state requirements as the visible controls.
- Explanations and uncertain or unsupported requests produce a visible reply. The model cannot provide arbitrary URLs, click selectors, submit forms, change settings, log out, or bypass answer checking. To add a new capability, add a typed action, server validation, and a UI handler, then test the boundary. This keeps the catalog dynamic while keeping effects predictable.

## Expected behavior

1. The guide is available on landing, login, registration, and all learning routes. The reminder says **Press Ctrl+Shift+M for voice help**. The microphone shortcut and button start or stop recording; keyboard users can reach all controls with Tab and activate buttons with Enter or Space.
2. The transcript is visible and editable. Commands such as “Open lesson two,” “Practice the next lesson,” and “Go to the next letter” are classified into structured actions using the current lesson catalog and route. Unknown requests receive clarification.
3. The server validates the action and target, computes the route and reply, and rate limits voice endpoints. Visitors can use voice on public pages and are asked to sign in for protected destinations.
4. The UI dispatches lesson actions locally. Successful actions preserve existing progress and feedback behavior. MAI Voice reads navigation replies; browser speech synthesis is the fallback. Lesson handlers speak their own prompts and feedback. Visible text remains available and playback has replay, pause, stop, and volume controls.
5. A local API outage produces an actionable message rather than the browser's raw “Load failed” error.

## Observed results

- A live Muse Glimmer call classified “Open lesson two” to an actual lesson and “Go to the next letter” to the `next` lesson action with the revised structured schema.
- Earlier live provider checks synthesized and transcribed Turkish speech, routed “Dersleri aç” to lessons, and passed a WebM/Opus Chromium recording through the local API and configured speech models. A provider regression test requires WebM to use Whisper and M4A to use MAI after MAI returned HTTP 400 for a valid WebM sample.
- `npm run typecheck`, `npm test` (28 tests), `npm run lint`, and `npm run web:build` passed. The Chromium UI smoke test passed landing-page access, protected lesson redirect, Ctrl+Shift+M microphone control, an API outage message, typed navigation, voice-driven next-letter action during a lesson, and the existing route and settings checks.
- The real unauthenticated `POST /api/voice/interpret` for “Open lesson two” returned HTTP 200 and `/lessons/2`, with a sign-in reply. `npm run test:voice` passed a synthetic Turkish WebM recording through the local API, transcription, Muse Glimmer, and `/lessons` navigation. This verifies the previously failing HTTP 400 path with synthetic audio; it does not measure real microphone recognition.

## Limitations

- Recognition quality and model availability vary with microphone, accent, network, and provider. No user study or accuracy claim has been made.
- The guide supports the listed actions. It does not perform arbitrary browser instructions or operate physical hardware. The physical microphone and ESP32 packet format remain unspecified.
- Audio and transcripts are sent to the selected model providers through OpenRouter; sixdots does not persist them.
