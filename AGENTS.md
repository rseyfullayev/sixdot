# Project instructions

## Current scope

Implement the user-facing local sixdots Braille learning application described in `docs/architecture/er_diagram.md`, `docs/architecture/seq_diagram.md`, and the Student Hackathon 2026 technical brief. The ER and sequence diagrams are the architecture source of truth. Run the app and PostgreSQL locally; do not add cloud deployment unless a later goal explicitly changes this constraint.

## Hackathon rulebook

- Build a working AI product within the 48-hour event. The technical brief will be provided by organizers on the event day; check it before finalizing implementation choices.
- Use Muse Glimmer as the primary model when AI functionality is approved. Other tools and models are allowed. Use Meta Muse Image for concept visuals and mockups.
- Prepare a public GitHub repository, an 8–15 slide pitch deck, and a short concept section with product mockups for submission by Sunday, December 6, 2026 at 13:00. The final presentation is five minutes plus five minutes of jury Q&A, in Turkish or English.
- The rulebook lists Education & Learning, Health & Wellbeing, Economy & Productivity, and Martech & AI Tools as themes. It does not specify a required architecture or scoring rubric. Keep architecture guidance below as team quality standards, not organizer rules.

## Working rules

- Use Node.js 22+, npm, strict TypeScript, and ESM. Run `npm run typecheck` and `npm test` after code changes.
- Keep secrets in local environment variables; never commit `.env`, keys, learner data, or provider logs. AI calls, if later approved, belong on the server.
- Make accessibility a design requirement: keyboard operation, screen reader semantics, audio feedback with equivalent text, and a way to repeat or control spoken instructions. Validate with users where possible.
- For each approved feature, document the goal, assumptions, expected behavior, observed results, and limitations. Do not present estimates or the source concept document's learning-time claims as measured results.
- Keep the E-R diagram aligned with schema changes and the sequence diagram aligned with the implemented learning flow. State the Braille standard and language explicitly.
- Keep domain rules separate from delivery (HTTP/UI), storage, and AI adapters. Document major design choices and test behavior at the appropriate boundary.
