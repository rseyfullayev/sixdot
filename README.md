# sixdot

**Learn Braille by touch.** sixdot is an interactive learning app for English & Turkish uncontracted six-dot Braille. It combines short lessons, tactile pattern practice, spoken guidance, and immediate feedback.

Built for the **Education & Learning** theme of Student Hackathon 2026, sixdot currently teaches the letters A–J across two lessons. It is a working prototype; its learning approach and outcomes have not been validated through a learner study.

## Table of contents

- [What you can do](#what-you-can-do)
- [Device](#device)
- [Learning experience](#learning-experience)
- [Voice guide](#voice-guide)
- [Accessibility](#accessibility)
- [Architecture](#architecture)
  - [E-R diagram](docs/architecture/er_diagram.md)
  - [Sequence diagram](docs/architecture/seq_diagram.md)
  - [Architecture notes](docs/architecture/README.md)
  - [API contract](docs/api.md)
- [AI features](#ai-features)
- [Current scope](#current-scope)

## What you can do

- Create an account and track lesson progress.
- Learn a letter's raised-dot pattern, then recall it using a virtual six-button Braille cell.
- Use a classic Arduino Nano over USB as an optional six-button input device.
- Hear spoken prompts, check answers, and request an optional Braille coach hint.
- Move around the app with the voice guide or standard navigation.

## Device

The six-button USB Braille device prototype:

![sixdot six-button USB Braille device](docs/images/sixdot-device.jpg)

## Learning experience

The public pages introduce sixdot and provide sign-in and registration. Signed-in learners can review their dashboard, follow a walkthrough, choose a lesson, practice letters, and review progress. Lessons and attempts are associated with the learner's account.

The curriculum is **English uncontracted Braille, letters A–J**. The interface is available in English and Turkish; changing the interface language does not change the Braille alphabet or lesson content.

## Voice guide

Press **Ctrl+Shift+M** to start voice recording and press it again to stop. The same shortcut opens the guide for typed commands and playback controls. You can also focus the microphone button with Tab and activate it with Enter or Space. Replies remain visible as text and can be replayed, paused, stopped, or adjusted in volume.

Try commands such as “Open lessons,” “Open lesson two,” “Go to the next letter,” “Toggle dot three,” or “Show my progress.” The guide can navigate available pages and lessons and operate the current lesson. Typed commands remain available if speech recognition is unavailable.

## Accessibility

The learning controls support keyboard input: keys **1–6** toggle Braille dots and **Enter** checks the pattern. Spoken instructions have visible text equivalents, and learners can repeat prompts or mute speech. Navigation and feedback include screen reader semantics.

## Architecture

The architecture diagrams describe the account, lesson, exercise, and progress data model and the sequence of the learning flow. The service uses a React and TypeScript interface, a Node.js API, and PostgreSQL storage. Braille rules stay in application code; AI services do not decide whether an answer is correct or write learning records.

### E-R diagram

The [E-R diagram](docs/architecture/er_diagram.md) describes the database entities and their relationships.

### Sequence diagram

The [sequence diagram](docs/architecture/seq_diagram.md) shows how a learner moves through a lesson and how the application handles input, feedback, and progress.

See the [architecture notes](docs/architecture/README.md), [API contract](docs/api.md), and [USB device design](docs/device-usb.md) for implementation details.

## AI features

Muse Glimmer provides optional Braille hints and classifies voice commands. The hint receives the target letter, correct dot numbers, and the latest submitted pattern. The voice guide receives the transcript, current page, allowed actions, and available lessons. The application validates each response and routes actions through the same lesson controls learners use directly.

Speech recognition and spoken replies use configured provider services. AI features depend on provider availability; the core lessons and virtual Braille input do not.

## Current scope

- The curriculum covers A–J only. It does not yet include contractions, numbers, or Turkish Braille lessons.
- The adaptive recall heuristic has not been validated against learner outcomes.
- Browser speech voices vary by operating system.
- USB input requires a configured Nano, flashed firmware, and a hardware check. The virtual device remains available; Bluetooth is outside the current scope.
- The coach and voice guide depend on configured AI providers and available service access.

The project is licensed under [MIT](LICENSE).
