CREATE TABLE IF NOT EXISTS user_preference (
  user_id integer PRIMARY KEY REFERENCES "user"(user_id) ON DELETE CASCADE,
  audio_enabled boolean NOT NULL DEFAULT true,
  daily_goal integer NOT NULL DEFAULT 5 CHECK (daily_goal BETWEEN 1 AND 30),
  selected_device_id integer REFERENCES device(device_id)
);
