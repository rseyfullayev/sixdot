## Implemented learning sequence

The current input device is the virtual six-button Braille cell in the browser. A physical ESP32/BLE adapter can be added after its transport and packet format are specified.

```mermaid
sequenceDiagram
    actor Learner
    participant UI as React pages and virtual device
    participant API as Local Node API
    participant DB as Local PostgreSQL
    participant Muse as Muse Glimmer via OpenRouter
    participant STT as Whisper or MAI Transcribe via OpenRouter
    participant TTS as MAI Voice via OpenRouter

    Learner->>UI: Register or log in
    UI->>API: POST /api/auth/register or /login
    API->>DB: Store or verify credential and create session
    API-->>UI: Learner and HttpOnly session cookie

    opt Learner uses the voice guide
        Learner->>UI: Press microphone button and speak, then stop
        UI->>API: POST /api/voice/transcribe (short audio)
        API->>STT: Transcribe in selected interface language
        STT-->>API: Transcript
        API-->>UI: Editable transcript
        UI->>API: POST /api/voice/interpret (transcript and current route)
        API->>Muse: Classify fixed navigation or explanation intent
        Muse-->>API: Structured intent and destination
        API->>API: Validate destination and derive local route and reply
        API-->>UI: Allowed route and visible reply
        UI->>UI: Navigate to the allowed page when requested
        UI->>API: POST /api/voice/speak (validated intent)
        API->>TTS: Synthesize the server-derived reply
        TTS-->>API: MP3 audio
        API-->>UI: MP3 audio (browser voice fallback on failure)
        UI-->>Learner: Show reply and play controllable speech
    end

    Learner->>UI: Open a lesson or practice path
    UI->>API: GET /api/lessons/:id and POST /api/sessions
    API->>DB: Read lesson and create learner session
    API-->>UI: Lesson and session ID

    loop Until each letter in the lesson is solved
        UI->>API: POST /api/sessions/:id/next
        API->>DB: Read knowledge and session exercises
        API->>API: Rank remaining letters by estimated recall
        API-->>UI: Next letter and exercise ID
        UI-->>Learner: Display and optionally speak target letter
        Learner->>UI: Toggle six dots by button or keyboard
        UI->>API: POST /api/exercises/:id/attempts
        API->>API: Compare six-bit mask to Braille answer
        API->>DB: Save attempt and update knowledge state
        API-->>UI: Correctness and text feedback
        UI-->>Learner: Show and optionally speak feedback
        opt Learner asks for a hint
            UI->>API: POST /api/exercises/:id/hint
            API->>Muse: Request structured Braille guidance
            Muse-->>API: Hint and practice tip
            API-->>UI: Generated guidance
        end
    end

    API->>DB: Mark completed lesson session
    Learner->>UI: Open dashboard or progress
    UI->>API: GET /api/overview and /api/progress
    API->>DB: Read learner attempts and knowledge
    API-->>UI: Saved progress and review estimates
```
