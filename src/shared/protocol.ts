// The one definition of what a room, a participant, and a message look like, and of every
// message the browser and the room server exchange over the WebSocket. Both src/server and
// src/client import this file, so a change to a shape here is a compile error everywhere it
// breaks (Agent Rooms ADR-0002 QST-CAN-WE-USE-TYPESCRIPT--J).
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import type { RepoRef } from "./repo-link.ts";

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

/**
 * What a conversation is for (ADR-0005). `advice`: while building; no score, nothing reaches
 * the instructor. `review`: after submitting; ends in a report (milestone 3, not built yet).
 */
export type ConversationMode = "advice" | "review";

/** Which version of the repository the TA has read. The README's text never goes to the page. */
export interface SnapshotInfo {
  /** The full commit id. */
  commit: string;
  hasReadme: boolean;
  /** The README was longer than the TA is given, and was cut. */
  readmeTruncated: boolean;
  /** ISO-8601 timestamp of the read. */
  readAt: string;
}

/** What a conversation is about: the repository the student gave, what was read, and the mode. */
export interface RoomInfo {
  /** Null only for conversations made before repositories existed (milestone 1). */
  repo: RepoRef | null;
  /** Null only for conversations made before the server read repositories. */
  snapshot: SnapshotInfo | null;
  mode: ConversationMode;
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
      room: RoomInfo;
      history: ChatMessage[];
      /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
      demoAgent: boolean;
    }
  | { type: "message"; message: ChatMessage }
  /** The owner switched the in-server agent on or off (pushed to every open room). */
  | { type: "status"; demoAgent: boolean }
  | { type: "error"; error: string };

// ---- HTTP -------------------------------------------------------------------------------

/** Body of `POST /api/rooms`: start a conversation about a repository (ADR-0008). */
export interface CreateRoomRequest {
  /** The link the student pasted; the server reads the repository out of it. */
  repoUrl: string;
  mode: ConversationMode;
  /** Required when the server has a start code set (ADR-0008 QST-OPEN-START = B). */
  startCode?: string;
}

/** Response of `POST /api/rooms`. A refusal is `{ error }` with a 4xx status instead. */
export interface CreateRoomResponse {
  roomId: string;
}

/** Response of `GET /api/status` (public). */
export interface StatusResponse {
  /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
  demoAgent: boolean;
  /** Does starting a conversation need a code? The code itself is never sent to the page. */
  startCodeRequired: boolean;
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
