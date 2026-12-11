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
CREATE TABLE IF NOT EXISTS rooms (
  id          text PRIMARY KEY,                        -- 128-bit random token; the room's link
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- What a conversation is about (ADR-0008). Added with ALTER so databases created in
-- milestone 1 gain the columns; conversations from then have no repository.
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS repo_owner text;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS repo_name  text;
ALTER TABLE rooms ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'advice'
  CHECK (mode IN ('advice', 'review'));

-- What the server read from the repository, and when (ADR-0008, step 2). One row per read:
-- the first when the conversation starts, another each time the student asks for a re-read.
-- The newest row is what the TA is talking about.
CREATE TABLE IF NOT EXISTS repo_snapshots (
  id                bigserial PRIMARY KEY,
  room_id           text NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  commit_sha        text NOT NULL,
  readme            text,                              -- null: the repository has no README
  readme_truncated  boolean NOT NULL DEFAULT false,
  read_at           timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS repo_snapshots_room_id_id ON repo_snapshots (room_id, id);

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

-- The owner's settings (Agent Rooms ADR-0009). Stored here so a change is instant and
-- survives restarts.
CREATE TABLE IF NOT EXISTS settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
`;
