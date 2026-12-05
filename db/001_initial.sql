CREATE TABLE IF NOT EXISTS "user" (
  user_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 100),
  email text NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS device (
  device_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  serial_number text NOT NULL UNIQUE,
  firmware_version text NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson (
  lesson_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title text NOT NULL,
  sequence_number integer NOT NULL UNIQUE,
  description text NOT NULL
);

CREATE TABLE IF NOT EXISTS character (
  character_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  letter text NOT NULL UNIQUE,
  braille_mask integer NOT NULL CHECK (braille_mask BETWEEN 1 AND 63)
);

CREATE TABLE IF NOT EXISTS session (
  session_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id integer NOT NULL REFERENCES "user"(user_id),
  lesson_id integer NOT NULL REFERENCES lesson(lesson_id),
  device_id integer NOT NULL REFERENCES device(device_id),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS lesson_character (
  lesson_id integer NOT NULL REFERENCES lesson(lesson_id),
  character_id integer NOT NULL REFERENCES character(character_id),
  PRIMARY KEY (lesson_id, character_id)
);

CREATE TABLE IF NOT EXISTS user_knowledge (
  user_id integer NOT NULL REFERENCES "user"(user_id),
  character_id integer NOT NULL REFERENCES character(character_id),
  correct_count integer NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  incorrect_count integer NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
  half_life double precision NOT NULL DEFAULT 1 CHECK (half_life > 0),
  last_reviewed_at timestamptz,
  PRIMARY KEY (user_id, character_id)
);

CREATE TABLE IF NOT EXISTS exercise (
  exercise_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  session_id integer NOT NULL REFERENCES session(session_id),
  character_id integer NOT NULL REFERENCES character(character_id),
  sequence_number integer NOT NULL,
  predicted_recall double precision NOT NULL CHECK (predicted_recall BETWEEN 0 AND 1),
  exercise_type text NOT NULL CHECK (exercise_type IN ('guided', 'recall')),
  UNIQUE (session_id, sequence_number)
);

CREATE TABLE IF NOT EXISTS attempt (
  attempt_id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  exercise_id integer NOT NULL REFERENCES exercise(exercise_id),
  submitted_mask integer NOT NULL CHECK (submitted_mask BETWEEN 0 AND 63),
  is_correct boolean NOT NULL,
  hint_used boolean NOT NULL DEFAULT false,
  response_time_ms integer NOT NULL CHECK (response_time_ms >= 0),
  submitted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS exercise_session_idx ON exercise(session_id);
CREATE INDEX IF NOT EXISTS attempt_exercise_idx ON attempt(exercise_id);
