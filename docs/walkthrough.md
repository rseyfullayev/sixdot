# In-app walkthrough

## Goal

Give a new learner a clear route through the local sixdots app and direct links to each learning area.

## Assumptions

- The learner is signed in. The walkthrough is a protected route at `/walkthrough`.
- The app teaches English six-dot Braille letters, with English and Turkish interface text.
- Voice commands and model-generated narration remain a proposed feature; this walkthrough uses readable text and links.

## Expected behavior

The learning navigation opens the walkthrough. A table of contents jumps to five sections: dashboard, lessons, practice, progress, and settings. Each section explains the area and links to it. The practice section describes keyboard and dot-button input and the existing repeat control.

## Observed results

`npm run web:build` and `npm run typecheck` passed. `npm test` passed all 23 tests when permitted to bind its temporary localhost port. The running Vite server returned HTTP 200 for `/walkthrough`, and the API returned `{"status":"ok"}` from `/health`.

## Limitations

The walkthrough is a static guide. It does not track completion or listen for voice commands.
