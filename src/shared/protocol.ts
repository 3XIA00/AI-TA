// The one definition of what a room, a participant, and a message look like, and of every
// message the browser and the room server exchange over the WebSocket. Both src/server and
// src/client import this file, so a change to a shape here is a compile error everywhere it
// breaks (Agent Rooms ADR-0002 QST-CAN-WE-USE-TYPESCRIPT--J).
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).

/** People and the in-server agent are the same kind of thing in a room (Agent Rooms ADR-0003). */
export type ParticipantKind = "human" | "agent";

export interface Participant {
  id: string;
  roomId: string;
  kind: ParticipantKind;
  displayName: string;
}

export interface ChatMessage {
  id: string;
  roomId: string;
  participantId: string;
  /** Copied onto each message so a client can render it without a separate lookup. */
  displayName: string;
  kind: ParticipantKind;
  body: string;
  /** ISO-8601 timestamp, set by the server. */
  createdAt: string;
}

export const MAX_MESSAGE_LENGTH = 4000;
export const MAX_DISPLAY_NAME_LENGTH = 40;

// ---- browser → server -------------------------------------------------------------------

export type ClientEvent =
  /**
   * `participantId` resumes an earlier identity in this room (Agent Rooms ADR-0008): after a
   * reconnect, or when a visitor chooses "Continue as …". Unknown or foreign ids fall back to
   * a new participant named `displayName`.
   */
  | { type: "join"; roomId: string; displayName: string; participantId?: string }
  | { type: "send"; body: string };

// ---- server → browser -------------------------------------------------------------------

export type ServerEvent =
  | {
      type: "joined";
      participant: Participant;
      history: ChatMessage[];
      /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
      demoAgent: boolean;
    }
  | { type: "message"; message: ChatMessage }
  /** The owner switched the in-server agent on or off (pushed to every open room). */
  | { type: "status"; demoAgent: boolean }
  | { type: "error"; error: string };

// ---- HTTP -------------------------------------------------------------------------------

/** Response of `POST /api/rooms`. */
export interface CreateRoomResponse {
  roomId: string;
}

/** Response of `GET /api/status` (public). */
export interface StatusResponse {
  /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
  demoAgent: boolean;
}

/** Response of `GET/POST /api/admin/settings` (owner only, Agent Rooms ADR-0009). */
export interface AdminSettingsResponse {
  demoAgent: boolean;
  /** False when the server has no model key configured (no OPENROUTER_KEY). */
  demoAvailable: boolean;
  repliesToday: number;
  perDay: number;
  perRoomPerHour: number;
  roomCount: number;
}
