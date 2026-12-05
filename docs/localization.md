# TR / EN interface verification

## Goal and assumptions

Add a simple Turkish and English switch to public and signed-in navigation. The selected language changes the interface and spoken prompts. The existing A–J lessons remain English uncontracted six-dot Braille; this feature does not introduce Turkish Braille characters or change saved learning records.

## Expected behavior

- TR and EN controls are keyboard accessible, expose the current selection, and remain visible in mobile navigation.
- Public pages, authenticated routes, built-in lesson titles and descriptions, feedback, and screen reader labels use the selected language without losing the current route or exercise.
- The choice survives a page reload in the same browser and updates the document language and title.
- Speech synthesis uses `tr-TR` or `en-US`. Optional Muse Glimmer hints request the selected language from the server.

## Observed results

- `npm run typecheck`, `npm test` (23 tests), `npm run lint`, and `npm run web:build` passed.
- `npm run test:ui` passed the public language switch, reload persistence, translated lesson and progress routes, translated incorrect-answer feedback, and switching back to English during an exercise, alongside the existing learning flow.

## Limitations

- The browser or operating system may not have a Turkish speech voice; spoken output depends on available voices.
- Muse hint language is requested but a live model response was not checked because local provider credentials are unavailable. The generated hint can still be inaccurate, so the displayed Braille pattern remains authoritative.
- The two built-in lesson titles and descriptions are translated in the web app. New server-provided lesson content needs corresponding translations before it can appear in Turkish.
