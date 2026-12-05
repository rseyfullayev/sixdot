# Muse Glimmer server adapter

This module is copied from the neighboring `hackathon_agent` project and used by `src/api.ts` for structured Braille hints. It reads `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, and `OPENROUTER_BASE_URL` from the server environment. The default model is `meta/muse-glimmer-30b`. Configuration and provider errors are normalized by `AIError`; prompts and credentials stay on the server.

The app calls `generateJSON` with a Zod schema requiring `hint` and `practiceTip`. No model output determines the correct Braille mask or updates learner knowledge.
