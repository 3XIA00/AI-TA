// RoomService: everything the platform knows about rooms, participants, and messages.
//
// The WebSocket layer (app.ts) is one *subscriber* of the per-room "message" events emitted
// here; the in-server agent (ta.ts) is another, listening to every room at once.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md): the outside-agent methods and
// room expiry are gone (ADR-0007 of this repository).
import { randomBytes, randomUUID } from "node:crypto";
import { EventEmitter } from "node:events";
import type pg from "pg";
import {
  ATTACHMENT_EXTENSIONS,
  MAX_AGENT_MESSAGE_LENGTH,
  MAX_ATTACHMENT_LENGTH,
  MAX_ATTACHMENT_NAME_LENGTH,
  MAX_DISPLAY_NAME_LENGTH,
  MAX_MESSAGE_LENGTH,
  type Attachment,
  type ChatMessage,
  type Participant,
  type ParticipantKind,
  type ResourceKind,
  type RoomInfo,
} from "../shared/protocol.ts";

/** A user-facing problem (bad input, unknown room) — safe to show to the client. */
export class RoomError extends Error {}

/**
 * An attached file must be a .txt or .md file of plain text within the size limit (ADR-0014,
 * from Agent Rooms). Checked here and not only on the page: anyone can send the server
 * whatever they like.
 */
function checkAttachment(a: Attachment): void {
  const name = a.name.trim();
  if (!name || name.length > MAX_ATTACHMENT_NAME_LENGTH) throw new RoomError("That file name won't work.");
  if (!ATTACHMENT_EXTENSIONS.some((ext) => name.toLowerCase().endsWith(ext))) {
    throw new RoomError("Only .txt and .md files can be attached.");
  }
  if (!a.text.trim()) throw new RoomError("That file is empty.");
  if (a.text.length > MAX_ATTACHMENT_LENGTH) {
    throw new RoomError(`Files can be at most ${MAX_ATTACHMENT_LENGTH.toLocaleString("en-US")} characters.`);
  }
  // Postgres text cannot hold NUL bytes; they only appear in binary files renamed to .txt.
  if (a.text.includes("\u0000")) throw new RoomError("That file doesn't look like plain text.");
}

/** Shown for a link whose room doesn't exist (mistyped, or deleted). */
export const ROOM_GONE = "This class doesn't exist. Check the link, or create a new class.";

/** A resource of a class with its full text, as the server stores it and the TA reads it. */
export interface ClassResource {
  kind: ResourceKind;
  title: string;
  /** Where it was read from; null for pasted text. */
  source: string | null;
  body: string;
}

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
   * Create a class with its resources and its room (ADR-0010, step L2). Both ids are
   * unguessable 128-bit tokens: the room's link *is* the access to it.
   */
  async createClass(name: string, resources: ClassResource[]): Promise<{ classId: string; roomId: string }> {
    const classId = randomBytes(16).toString("base64url");
    const roomId = randomBytes(16).toString("base64url");
    // One statement, so a class never exists without its room or with half its resources.
    await this.#pool.query(
      `WITH class AS (
         INSERT INTO classes (id, name) VALUES ($1, $2) RETURNING id
       ), room AS (
         INSERT INTO rooms (id, class_id) SELECT $3, id FROM class
       )
       INSERT INTO resources (class_id, kind, title, source, body)
       SELECT class.id, r.kind, r.title, r.source, r.body
       FROM class, unnest($4::text[], $5::text[], $6::text[], $7::text[]) WITH ORDINALITY
              AS r(kind, title, source, body, position)
       ORDER BY r.position`,
      [
        classId,
        name,
        roomId,
        resources.map((r) => r.kind),
        resources.map((r) => r.title),
        resources.map((r) => r.source),
        resources.map((r) => r.body),
      ],
    );
    return { classId, roomId };
  }

  /**
   * What the room belongs to: its class and a list of the class's resources, without their
   * text. Throws ROOM_GONE for a link that leads nowhere.
   */
  async roomInfo(roomId: string): Promise<RoomInfo> {
    const { rows } = await this.#pool.query<{ class_id: string | null; name: string | null }>(
      "SELECT r.class_id, c.name FROM rooms r LEFT JOIN classes c ON c.id = r.class_id WHERE r.id = $1",
      [roomId],
    );
    const row = rows[0];
    if (!row) throw new RoomError(ROOM_GONE);
    if (!row.class_id || row.name === null) return { class: null };
    const resources = await this.#pool.query<{
      id: string;
      kind: ResourceKind;
      title: string;
      source: string | null;
      chars: number;
    }>(
      "SELECT id, kind, title, source, length(body) AS chars FROM resources WHERE class_id = $1 ORDER BY id",
      [row.class_id],
    );
    return {
      class: {
        id: row.class_id,
        name: row.name,
        resources: resources.rows.map((r) => ({
          id: String(r.id),
          kind: r.kind,
          title: r.title,
          chars: r.chars,
          source: r.source,
        })),
      },
    };
  }

  /**
   * The class a room belongs to, with the full text of its resources: what the TA teaches
   * from. Null for a room that has no class (made before classes existed).
   */
  async classMaterial(roomId: string): Promise<{ name: string; resources: ClassResource[] } | null> {
    const { rows } = await this.#pool.query<{
      name: string;
      kind: ResourceKind | null;
      title: string | null;
      source: string | null;
      body: string | null;
    }>(
      `SELECT c.name, s.kind, s.title, s.source, s.body
       FROM rooms r
       JOIN classes c ON c.id = r.class_id
       LEFT JOIN resources s ON s.class_id = c.id
       WHERE r.id = $1
       ORDER BY s.id`,
      [roomId],
    );
    if (!rows[0]) return null;
    return {
      name: rows[0].name,
      resources: rows.flatMap((r) =>
        r.kind && r.title !== null && r.body !== null
          ? [{ kind: r.kind, title: r.title, source: r.source, body: r.body }]
          : [],
      ),
    };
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

  /**
   * The model a person chose for the answers to their own messages in their room (ADR-0015).
   * Whether it is still offered is checked when it is used, not here.
   */
  async chooseModel(participantId: string, model: string): Promise<void> {
    await this.#pool.query("UPDATE participants SET model = $2 WHERE id = $1", [participantId, model]);
  }

  /** The model that participant chose; null if they never chose. */
  async chosenModel(participantId: string): Promise<string | null> {
    const { rows } = await this.#pool.query<{ model: string | null }>(
      "SELECT model FROM participants WHERE id = $1",
      [participantId],
    );
    return rows[0]?.model ?? null;
  }

  /**
   * Store a message and notify every subscriber of its room. `model`: for an answer of the
   * TA, the model that wrote it (ADR-0015).
   */
  async postMessage(
    participant: Participant,
    body: string,
    attachment?: Attachment,
    model?: string,
  ): Promise<ChatMessage> {
    const text = body.trim();
    if (!text && !attachment) throw new RoomError("Messages can't be empty.");
    if (attachment) checkAttachment(attachment);
    // A person's message and the TA's have different limits (protocol.ts says why).
    const limit = participant.kind === "agent" ? MAX_AGENT_MESSAGE_LENGTH : MAX_MESSAGE_LENGTH;
    if (text.length > limit) {
      throw new RoomError(`Messages can be at most ${limit.toLocaleString("en-US")} characters.`);
    }
    const { rows } = await this.#pool.query<{ id: string; created_at: Date }>(
      `INSERT INTO messages (room_id, participant_id, body, attachment_name, attachment_text, model)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, created_at`,
      [participant.roomId, participant.id, text, attachment?.name.trim() ?? null, attachment?.text ?? null, model ?? null],
    );
    const row = rows[0]!;
    const message: ChatMessage = {
      id: String(row.id),
      roomId: participant.roomId,
      participantId: participant.id,
      displayName: participant.displayName,
      kind: participant.kind,
      body: text,
      ...(attachment && { attachment: { name: attachment.name.trim(), text: attachment.text } }),
      ...(model && { model }),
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
      attachment_name: string | null;
      attachment_text: string | null;
      model: string | null;
      created_at: Date;
    }>(
      `SELECT * FROM (
         SELECT m.id, m.participant_id, p.display_name, p.kind, m.body,
                m.attachment_name, m.attachment_text, m.model, m.created_at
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
      ...(r.attachment_name !== null && { attachment: { name: r.attachment_name, text: r.attachment_text ?? "" } }),
      ...(r.model !== null && { model: r.model }),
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
