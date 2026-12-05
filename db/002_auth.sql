CREATE TABLE IF NOT EXISTS auth_credential (
  user_id integer PRIMARY KEY REFERENCES "user"(user_id) ON DELETE CASCADE,
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auth_session (
  token_hash text PRIMARY KEY,
  user_id integer NOT NULL REFERENCES "user"(user_id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS auth_session_user_idx ON auth_session(user_id);
CREATE INDEX IF NOT EXISTS auth_session_expiry_idx ON auth_session(expires_at);
