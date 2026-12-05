# Local voice guide

## Goal

Let a signed-in learner speak or type a short Turkish or English command and reach the correct part of sixdots, with the same reply shown in text and read aloud. The curriculum remains English uncontracted six-dot Braille.

## Assumptions

- The existing `.env` OpenRouter key permits Muse Glimmer, Whisper Large V3 Turbo, MAI Transcribe 2.5, and MAI Voice 2.1 Flash. App and PostgreSQL stay local; model inference uses OpenRouter.
- “Button type microphone connector” is implemented as an accessible `type="button"` push-to-talk web control while hardware details await clarification. The ESP32 packet and microphone wiring are not specified in the architecture.
- Browser microphone recording requires localhost or HTTPS and user permission.

## Expected behavior

1. Ctrl+Shift+M or the microphone button starts a recording, shows a recording indicator, and stops when activated again or after 15 seconds. The button also works with Tab and Enter or Space. The server accepts supported audio formats up to 2 MB and discards the recording after transcription.
   Browser WebM/Opus and Ogg recordings use Whisper Large V3 Turbo. M4A, WAV, and MP3 use MAI Transcribe 2.5.
2. The resulting transcript is visible and editable. A typed command uses the same interpretation path.
3. Muse Glimmer returns a structured intent. Domain rules validate a fixed destination and derive the route and localized reply; the model cannot supply an arbitrary URL or click selector. Unsupported or ambiguous commands receive a clarification reply.
4. Navigation changes the React route. MAI Voice speaks the visible reply; browser speech synthesis is the fallback. Controls replay, pause, stop, and set volume. Voice input never submits answers, changes preferences, or logs out.
5. When the local API cannot be reached, the guide explains that the server must be restarted instead of displaying the browser's raw “Load failed” message.

## Observed results

- `npm run typecheck`, `npm test` (28 tests), `npm run lint`, and `npm run web:build` passed.
- The Chromium UI smoke test exercised the microphone button's `type="button"`, typed-command submission, allowed `/lessons` navigation, visible reply, and mobile layouts.
- A live provider check synthesized “Dersleri aç” with MAI Voice, transcribed the MP3 as “dersleri aç.” with MAI Transcribe, and Muse Glimmer selected `navigate` to `/lessons` with the Turkish reply “Dersler açılıyor.” This used synthetic speech, not a learner microphone.
- The same live provider sequence routed “Show my progress” to `/progress` in English. `npm run test:voice` passed through a Chromium microphone adapter using synthetic Turkish audio, the real local API, and the three configured models; it verified visible reply and navigation to `/lessons`.
- A Chromium regression test first reproduced the missing Ctrl+Shift+M shortcut, then passed after the keyboard handler was added. A second regression test captured the raw “Load failed” error from a simulated local API outage, then passed with the actionable message. The reported outage also reproduced with both local HTTP ports closed; after restarting the API and web servers, `/health`, `/api/health`, and the web page responded successfully.
- A valid synthetic WebM/Opus recording returned HTTP 400 from MAI Transcribe while the same speech as M4A succeeded. The WebM sample transcribed successfully with Whisper Large V3 Turbo. A provider regression test now requires WebM to use Whisper and M4A to use MAI.
- The live Chromium voice smoke test now uploads synthetic WebM/Opus, then passes through the local API, Whisper transcription, Muse Glimmer, and navigation to `/lessons`.

## Limitations

- Recognition quality and model availability vary with microphone, accent, network, and provider. No user study or accuracy claim has been made.
- The voice guide handles navigation and explanations, not lesson answers or hardware microphone input.
- Audio and transcript are sent to the selected model provider through OpenRouter. They are not persisted by sixdots.
