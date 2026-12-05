## Implemented learning sequence

The browser keeps the virtual six-button Braille cell. A classic Arduino Nano can also send button events over USB serial to the local Node bridge after the learner approves the peripheral in Settings. The physical pin map remains to be configured for the actual wiring.

```mermaid
sequenceDiagram
    actor Learner
    participant UI as React pages and virtual device
    participant Nano as Classic Nano over USB
    participant Bridge as Local Node USB bridge
    participant API as Local Node API
    participant DB as Local PostgreSQL
    participant Muse as Muse Glimmer via OpenRouter
    participant STT as Whisper or MAI Transcribe via OpenRouter
    participant TTS as MAI Voice via OpenRouter

    opt Voice guide from any public or learning page
        Learner->>UI: Ctrl+Shift+M or open guide and type
        opt Microphone input
            UI->>API: POST /api/voice/transcribe (short audio)
            API->>STT: Transcribe in selected interface language
            STT-->>API: Transcript
            API-->>UI: Editable transcript
        end
        UI->>API: POST /api/voice/interpret (transcript and current route)
        API->>DB: Read current lesson catalog and optional session
        API->>Muse: Classify allowed destination, lesson, or action
        Muse-->>API: Structured intent
        API->>API: Validate against catalog and derive route and reply
        API-->>UI: Validated action, route, and visible reply
        alt Navigation to a page or lesson
            UI->>UI: Navigate; protected route redirects through sign-in
        else Action in active lesson
            UI->>UI: Run existing start, next, check, clear, repeat, hint, or dot handler
        end
        opt Reply is not already spoken by lesson handler
            UI->>API: POST /api/voice/speak (validated intent)
            API->>TTS: Synthesize server-derived reply
            TTS-->>API: MP3 audio
            API-->>UI: MP3 audio (browser voice fallback on failure)
        end
        UI-->>Learner: Show reply and play controllable speech
    end

    Learner->>UI: Register or log in
    UI->>API: POST /api/auth/register or /login
    API->>DB: Store or verify credential and create session
    API-->>UI: Learner and HttpOnly session cookie

    opt Learner connects a USB Nano in Settings
        UI->>Bridge: GET /api/device/ports
        Bridge-->>UI: Discovered USB serial ports
        Learner->>UI: Select port and request connection
        UI->>Bridge: POST /api/device/request
        Bridge-->>UI: Waiting for explicit approval
        Learner->>UI: Approve peripheral
        UI->>Bridge: POST /api/device/approve
        Bridge->>Nano: Open serial port and send HELLO?
        Nano-->>Bridge: HELLO protocol, device ID, firmware version
        Bridge->>DB: Register device ID and firmware version
        Bridge-->>UI: Connected status and event stream
        UI->>Bridge: Claim active input tab
    end

    Learner->>UI: Open a lesson or practice path
    UI->>API: GET /api/lessons/:id and POST /api/sessions
    API->>DB: Read lesson and create learner session with connected or virtual device
    API-->>UI: Lesson and session ID

    loop Until each letter in the lesson is solved
        UI->>API: POST /api/sessions/:id/next
        API->>DB: Read knowledge and session exercises
        API->>API: Rank remaining letters by estimated recall
        API-->>UI: Next letter and exercise ID
        UI-->>Learner: Display and optionally speak target letter
        Learner->>UI: Toggle six dots by browser button or keyboard
        opt Physical Nano input
            Learner->>Nano: Press dot, Confirm, or Clear button
            Nano-->>Bridge: Debounced, versioned serial event
            Bridge-->>UI: Validated event to active tab only
            UI->>UI: Apply existing lesson action
        end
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
