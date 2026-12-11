// RoomService: everything the platform knows about rooms, participants, and messages.
//
// The WebSocket layer (app.ts) is one *subscriber* of the per-room "message" events emitted
// here; the in-server agent (demo-agent.ts) is another, listening to every room at once.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md): the outside-agent methods and
// room expiry are gone (ADR-0007 of this repository).
import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type pg from "pg";
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_MESSAGE_LENGTH,
  type ChatMessage,
  type ConversationMode,
  type Participant,
  type ParticipantKind,
  type RoomInfo,
} from "../shared/protocol.ts";
import type { RepoRef } from "../shared/repo-link.ts";
import type { RepoSnapshot } from "./github.ts";

/** A user-facing problem (bad input, unknown room) — safe to show to the client. */
export class RoomError extends Error {}

/** Shown for a link whose room doesn't exist (mistyped, or deleted). */
export const ROOM_GONE = "This conversation doesn't exist. Check the link, or start a new one.";

type MessageListener = (message: ChatMessage) => void;

export class RoomService {
  readonly #pool: pg.Pool;
  readonly #events = new EventEmitter();

  constructor(pool: pg.Pool) {
    this.#pool = pool;
    // Every open browser tab adds one listener per room; that is expected, not a leak.
    this.#events.setMaxListeners(0);
  }

  /**
   * Create a conversation about a repository. Its id is an unguessable 128-bit token: the
   * link *is* the access.
   */
  async createRoom(repo: RepoRef, mode: ConversationMode, snapshot: RepoSnapshot): Promise<string> {
    const id = randomBytes(16).toString("base64url");
    // One statement, so a conversation never exists without the snapshot it is about.
    await this.#pool.query(
      `WITH room AS (
         INSERT INTO rooms (id, repo_owner, repo_name, mode) VALUES ($1, $2, $3, $4) RETURNING id
       )
       INSERT INTO repo_snapshots (room_id, commit_sha, readme, readme_truncated)
       SELECT id, $5, $6, $7 FROM room`,
      [id, repo.owner, repo.name, mode, snapshot.commit, snapshot.readme, snapshot.readmeTruncated],
    );
    return id;
  }

  /** What the conversation is about. Throws ROOM_GONE for a link that leads nowhere. */
  async roomInfo(roomId: string): Promise<RoomInfo> {
    const { rows } = await this.#pool.query<{
      repo_owner: string | null;
      repo_name: string | null;
      mode: ConversationMode;
      commit_sha: string | null;
      has_readme: boolean | null;
      readme_truncated: boolean | null;
      read_at: Date | null;
    }>(
      `SELECT r.repo_owner, r.repo_name, r.mode,
              s.commit_sha, s.readme IS NOT NULL AS has_readme, s.readme_truncated, s.read_at
       FROM rooms r
       LEFT JOIN LATERAL (
         SELECT * FROM repo_snapshots WHERE room_id = r.id ORDER BY id DESC LIMIT 1
       ) s ON true
       WHERE r.id = $1`,
      [roomId],
    );
    const row = rows[0];
    if (!row) throw new RoomError(ROOM_GONE);
    return {
      repo: row.repo_owner && row.repo_name ? { owner: row.repo_owner, name: row.repo_name } : null,
      snapshot:
        row.commit_sha && row.read_at
          ? {
              commit: row.commit_sha,
              hasReadme: Boolean(row.has_readme),
              readmeTruncated: Boolean(row.readme_truncated),
              readAt: row.read_at.toISOString(),
            }
          : null,
      mode: row.mode,
    };
  }

  /** The newest read of the conversation's repository, README text included (for the TA). */
  async latestSnapshot(roomId: string): Promise<RepoSnapshot | null> {
    const { rows } = await this.#pool.query<{ commit_sha: string; readme: string | null; readme_truncated: boolean }>(
      "SELECT commit_sha, readme, readme_truncated FROM repo_snapshots WHERE room_id = $1 ORDER BY id DESC LIMIT 1",
      [roomId],
    );
    const row = rows[0];
    return row ? { commit: row.commit_sha, readme: row.readme, readmeTruncated: row.readme_truncated } : null;
  }

  async addParticipant(
    roomId: string,
    kind: ParticipantKind,
    displayName: string,
  ): Promise<Participant> {
    const name = displayName.trim();
    if (!name) throw new RoomError("Please choose a name.");
    if (name.length > MAX_DISPLAY_NAME_LENGTH) {
      throw new RoomError(`Names can be at most ${MAX_DISPLAY_NAME_LENGTH} characters.`);
    }
    const id = randomUUID();
    try {
      await this.#pool.query(
        "INSERT INTO participants (id, room_id, kind, display_name) VALUES ($1, $2, $3, $4)",
        [id, roomId, kind, name],
      );
    } catch (err) {
      // 23503 = foreign_key_violation: the room id doesn't exist.
      if ((err as { code?: string }).code === "23503") throw new RoomError(ROOM_GONE);
      throw err;
    }
    return { id, roomId, kind, displayName: name };
  }

  /**
   * Resume an existing human participant (Agent Rooms ADR-0008): a page that reconnects, or a visitor who
   * comes back to the room, continues as the same person instead of joining twice. Only a
   * human participant of *this* room can be resumed; anything else returns null.
   */
  async resumeHuman(roomId: string, participantId: string): Promise<Participant | null> {
    const { rows } = await this.#pool.query<{ display_name: string }>(
      "SELECT display_name FROM participants WHERE id = $1 AND room_id = $2 AND kind = 'human'",
      [participantId, roomId],
    );
    const row = rows[0];
    return row ? { id: participantId, roomId, kind: "human", displayName: row.display_name } : null;
  }

  /** Store a message and notify every subscriber of its room. */
  async postMessage(participant: Participant, body: string): Promise<ChatMessage> {
    const text = body.trim();
    if (!text) throw new RoomError("Messages can't be empty.");
    if (text.length > MAX_MESSAGE_LENGTH) {
      throw new RoomError(`Messages can be at most ${MAX_MESSAGE_LENGTH} characters.`);
    }
    const { rows } = await this.#pool.query<{ id: string; created_at: Date }>(
      `INSERT INTO messages (room_id, participant_id, body) VALUES ($1, $2, $3)
       RETURNING id, created_at`,
      [participant.roomId, participant.id, text],
    );
    const row = rows[0]!;
    const message: ChatMessage = {
      id: String(row.id),
      roomId: participant.roomId,
      participantId: participant.id,
      displayName: participant.displayName,
      kind: participant.kind,
      body: text,
      createdAt: row.created_at.toISOString(),
    };
    this.#events.emit(`message:${participant.roomId}`, message);
    this.#events.emit("message", message);
    return message;
  }

  /**
   * The room's messages, oldest first: the most recent `limit` of them, or, with `afterId`,
   * those newer than that message id.
   */
  async history(roomId: string, limit = 200, afterId?: string): Promise<ChatMessage[]> {
    const { rows } = await this.#pool.query<{
      id: string;
      participant_id: string;
      display_name: string;
      kind: ParticipantKind;
      body: string;
      created_at: Date;
    }>(
      `SELECT * FROM (
         SELECT m.id, m.participant_id, p.display_name, p.kind, m.body, m.created_at
         FROM messages m JOIN participants p ON p.id = m.participant_id
         WHERE m.room_id = $1 AND ($3::bigint IS NULL OR m.id > $3::bigint)
         ORDER BY m.id DESC
         LIMIT $2
       ) recent ORDER BY id ASC`,
      [roomId, limit, afterId ?? null],
    );
    return rows.map((r) => ({
      id: String(r.id),
      roomId,
      participantId: r.participant_id,
      displayName: r.display_name,
      kind: r.kind,
      body: r.body,
      createdAt: r.created_at.toISOString(),
    }));
  }

  // ---- in-server agent support (Agent Rooms ADR-0009) ----------------------------------

  /** The agent participants of a room. */
  async agentsIn(roomId: string): Promise<Participant[]> {
    const { rows } = await this.#pool.query<{ id: string; display_name: string }>(
      "SELECT id, display_name FROM participants WHERE room_id = $1 AND kind = 'agent' ORDER BY created_at",
      [roomId],
    );
    return rows.map((r) => ({ id: r.id, roomId, kind: "agent", displayName: r.display_name }));
  }

  /** Add the in-server agent to a room as a participant. */
  async addAgentToRoom(roomId: string, agentName: string): Promise<Participant> {
    return this.addParticipant(roomId, "agent", agentName);
  }

  /** Messages posted under an agent name since a time, in one room or (roomId null) everywhere. */
  async countAgentMessages(agentName: string, since: Date, roomId: string | null = null): Promise<number> {
    const { rows } = await this.#pool.query<{ n: number }>(
      `SELECT count(*)::int AS n
       FROM messages m JOIN participants p ON p.id = m.participant_id
       WHERE p.kind = 'agent' AND p.display_name = $1 AND m.created_at >= $2
         AND ($3::text IS NULL OR m.room_id = $3)`,
      [agentName, since, roomId],
    );
    return rows[0]?.n ?? 0;
  }

  async countRooms(): Promise<number> {
    const { rows } = await this.#pool.query<{ n: number }>("SELECT count(*)::int AS n FROM rooms");
    return rows[0]?.n ?? 0;
  }

  /** Subscribe to every new message in every room. Returns the unsubscribe function. */
  onAnyMessage(listener: MessageListener): () => void {
    this.#events.on("message", listener);
    return () => this.#events.off("message", listener);
  }

  /** Subscribe to new messages in one room. Returns the unsubscribe function. */
  onMessage(roomId: string, listener: MessageListener): () => void {
    const event = `message:${roomId}`;
    this.#events.on(event, listener);
    return () => this.#events.off(event, listener);
  }
}
