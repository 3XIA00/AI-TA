// Room server schema (Agent Rooms ADR-0004 "Data model"). Applied by migrate() in db.ts — by
// `npm run db:migrate`, on server start, and before tests.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md): no `left_at` (agents never leave
// a room here) and no `keep_forever` (no room expiry).
//
// Kept as a TypeScript string rather than a .sql file read from disk: reading a file
// relative to `import.meta.url` breaks under the jsdom test environment (its URL is not a
// file: URL), and a string also travels with the code wherever it runs.
// Idempotent on purpose: every statement is IF NOT EXISTS.
export const SCHEMA_SQL = /* sql */ `
-- A class: a name and the resources the TA teaches from (ADR-0009, ADR-0010 step L2).
CREATE TABLE IF NOT EXISTS classes (
  id          text PRIMARY KEY,                        -- 128-bit random token
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- What a class was given to teach from, kept as text. 'page' (a public web page) is allowed
-- here already so adding it later needs no change to this constraint.
CREATE TABLE IF NOT EXISTS resources (
  id        bigserial PRIMARY KEY,
  class_id  text NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  kind      text NOT NULL CHECK (kind IN ('text', 'repository', 'page')),
  title     text NOT NULL,
  source    text,                                      -- where it was read from; null for pasted text
  body      text NOT NULL,
  added_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resources_class_id_id ON resources (class_id, id);

CREATE TABLE IF NOT EXISTS rooms (
  id          text PRIMARY KEY,                        -- 128-bit random token; the room's link
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- The class a room belongs to. In phase 1 each class has one room; keeping the two apart
-- lets private rooms and study groups be added later (ADR-0010). Added with ALTER so that
-- databases from before classes gain the column; rooms from then have no class.
-- (Such databases also still hold rooms.repo_owner, rooms.repo_name, rooms.mode and the
-- table repo_snapshots from ADR-0008. Nothing reads or writes them now: see TD-6.)
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS class_id text REFERENCES classes(id) ON DELETE CASCADE;

-- People and the in-server agent alike are participants (Agent Rooms ADR-0003).
CREATE TABLE IF NOT EXISTS participants (
  id            text PRIMARY KEY,
  room_id       text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  kind          text NOT NULL CHECK (kind IN ('human', 'agent')),
  display_name  text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id              bigserial PRIMARY KEY,
  room_id         text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  participant_id  text NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  body            text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_room_id_id ON messages (room_id, id);

-- ADR-0014: a .txt or .md file sent with a message (both NULL when there is none). Added to
-- a table that already has rows on the deployed database, so both columns allow NULL.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachment_name text;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS attachment_text text;

-- Model choice (ADR-0015). messages.model: for an answer of the TA, the model that wrote it.
-- participants.model: the model a person chose for the answers to their own messages in this
-- room. Both allow NULL, so rows that already exist are untouched: NULL means "not recorded"
-- and "never chose".
ALTER TABLE messages ADD COLUMN IF NOT EXISTS model text;
ALTER TABLE participants ADD COLUMN IF NOT EXISTS model text;

-- The owner's settings (Agent Rooms ADR-0009). Stored here so a change is instant and
-- survives restarts.
CREATE TABLE IF NOT EXISTS settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- What each model call cost (ADR-0011), for the daily limit in dollars. Kept here so the
-- count survives a restart. Counts only: nothing that was said, and not which room.
CREATE TABLE IF NOT EXISTS model_calls (
  id                 bigserial PRIMARY KEY,
  at                 timestamptz NOT NULL DEFAULT now(),
  ta_name            text NOT NULL,
  purpose            text NOT NULL CHECK (purpose IN ('reply', 'decision')),
  model              text NOT NULL,
  prompt_tokens      integer NOT NULL,
  completion_tokens  integer NOT NULL,
  cost_usd           numeric(12, 6) NOT NULL
);
CREATE INDEX IF NOT EXISTS model_calls_by_time ON model_calls (ta_name, at);
`;
