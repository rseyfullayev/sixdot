## Database Entity–Relationship Diagram

```mermaid
erDiagram
    USER {
        int user_id PK
        string name
        string email
    }

    DEVICE {
        int device_id PK
        string serial_number UK
        string firmware_version
    }

    LESSON {
        int lesson_id PK
        string title
        int sequence_number
        string description
    }

    CHARACTER {
        int character_id PK
        string letter
        int braille_mask
    }

    SESSION {
        int session_id PK
        int user_id FK
        int lesson_id FK
        int device_id FK
        timestamp started_at
        timestamp completed_at
    }

    LESSON_CHARACTER {
        int lesson_id PK,FK
        int character_id PK,FK
    }

    USER_KNOWLEDGE {
        int user_id PK,FK
        int character_id PK,FK
        int correct_count
        int incorrect_count
        float half_life
        timestamp last_reviewed_at
    }

    USER_PREFERENCE {
        int user_id PK,FK
        boolean audio_enabled
        int daily_goal
        int selected_device_id FK
    }

    AUTH_CREDENTIAL {
        int user_id PK,FK
        string password_salt
        string password_hash
    }

    AUTH_SESSION {
        string token_hash PK
        int user_id FK
        timestamp expires_at
    }

    EXERCISE {
        int exercise_id PK
        int session_id FK
        int character_id FK
        int sequence_number
        float predicted_recall
        string exercise_type
    }

    ATTEMPT {
        int attempt_id PK
        int exercise_id FK
        int submitted_mask
        boolean is_correct
        boolean hint_used
        int response_time_ms
        timestamp submitted_at
    }

    DEVICE ||--o{ SESSION : used_in
    USER ||--o{ SESSION : starts
    LESSON ||--o{ SESSION : instantiated_as

    LESSON ||--o{ LESSON_CHARACTER : contains
    CHARACTER ||--o{ LESSON_CHARACTER : included_in

    USER ||--o{ USER_KNOWLEDGE : possesses
    CHARACTER ||--o{ USER_KNOWLEDGE : describes

    USER ||--o| USER_PREFERENCE : configures
    DEVICE ||--o{ USER_PREFERENCE : selected_by
    USER ||--o| AUTH_CREDENTIAL : authenticates_with
    USER ||--o{ AUTH_SESSION : signs_in_with

    SESSION ||--o{ EXERCISE : contains
    CHARACTER ||--o{ EXERCISE : tests

    EXERCISE ||--o{ ATTEMPT : receives
```
