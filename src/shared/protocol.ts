// The one definition of what a room, a participant, and a message look like, and of every
// message the browser and the room server exchange over the WebSocket. Both src/server and
// src/client import this file, so a change to a shape here is a compile error everywhere it
// breaks (Agent Rooms ADR-0002 QST-CAN-WE-USE-TYPESCRIPT--J).
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).

import type { ModelOffer } from "./models.ts";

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
  /** May be empty when the message is a file alone. */
  body: string;
  /** A .txt or .md file sent with the message (ADR-0014); absent on most messages. */
  attachment?: Attachment;
  /** For an answer of the TA: the id of the model that wrote it (ADR-0015). */
  model?: string;
  /** ISO-8601 timestamp, set by the server. */
  createdAt: string;
}

/**
 * A text file attached to a person's message, for context too long to type (ADR-0014, taken
 * from Agent Rooms, its ADR-0013). Its text is not counted in MAX_MESSAGE_LENGTH.
 */
export interface Attachment {
  name: string;
  text: string;
}
export const MAX_ATTACHMENT_LENGTH = 100_000;
export const MAX_ATTACHMENT_NAME_LENGTH = 120;
export const ATTACHMENT_EXTENSIONS = [".txt", ".md"];

/**
 * Where a class's resource came from (ADR-0010, step L2). `text`: pasted by whoever made the
 * class. `repository`: the README of a public GitHub repository, read once by the server.
 */
export type ResourceKind = "text" | "repository";

/** One resource of a class, as the page sees it. Its text is for the TA and stays on the server. */
export interface ResourceInfo {
  id: string;
  kind: ResourceKind;
  title: string;
  /** How long its text is, in characters. */
  chars: number;
  /** For a repository: its address at the commit that was read. Null for pasted text. */
  source: string | null;
}

/** A class: a name and the resources the TA teaches from (ADR-0009, ADR-0010). */
export interface ClassInfo {
  id: string;
  name: string;
  resources: ResourceInfo[];
}

/** What a room belongs to. */
export interface RoomInfo {
  /** Null only for conversations made before classes existed (ADR-0007, ADR-0008). */
  class: ClassInfo | null;
}

export const MAX_MESSAGE_LENGTH = 4000;
/**
 * The TA's own messages may be longer than a person's: an answer with a worked example and
 * a drawing is several thousand characters (ADR-0013). Still bounded, so that one runaway
 * answer cannot fill the database or the page.
 */
export const MAX_AGENT_MESSAGE_LENGTH = 60_000;
export const MAX_DISPLAY_NAME_LENGTH = 40;
export const MAX_CLASS_NAME_LENGTH = 80;
export const MAX_RESOURCE_TITLE_LENGTH = 120;
export const MAX_RESOURCES = 20;
/**
 * The most text, in characters, a class's resources may hold together. All of it is given to
 * the TA on every reply (ADR-0010, "a reasonable context window"), so this bounds what one
 * reply costs.
 */
export const CLASS_RESOURCE_BUDGET = 60_000;

// ---- browser → server -------------------------------------------------------------------

export type ClientEvent =
  /**
   * `participantId` resumes an earlier identity in this room (Agent Rooms ADR-0008): after a
   * reconnect, or when a visitor chooses "Continue as …". Unknown or foreign ids fall back to
   * a new participant named `displayName`.
   */
  | { type: "join"; roomId: string; displayName: string; participantId?: string }
  | { type: "send"; body: string; attachment?: Attachment }
  /**
   * Choose the model that writes the TA's answers to this person's messages in this room
   * (ADR-0015). It must be one the owner offers. The choice is kept with the participant.
   */
  | { type: "choose-model"; model: string };

// ---- server → browser -------------------------------------------------------------------

export type ServerEvent =
  | {
      type: "joined";
      participant: Participant;
      room: RoomInfo;
      history: ChatMessage[];
      /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
      taOn: boolean;
      /** The models a person here may choose, and the default (ADR-0015). */
      models: ModelOffer;
      /** The model this person chose earlier in this room; null if they never chose. */
      chosenModel: string | null;
    }
  | { type: "message"; message: ChatMessage }
  /**
   * The owner changed a setting: the TA switched on or off, or the models offered (pushed to
   * every open room).
   */
  | { type: "status"; taOn: boolean; models: ModelOffer }
  /** This person's choice of model was stored (the answer to `choose-model`). */
  | { type: "model"; chosenModel: string }
  | { type: "error"; error: string };

// ---- HTTP -------------------------------------------------------------------------------

/** A resource as it is handed in when a class is made. */
export type NewResource =
  | { kind: "text"; title: string; text: string }
  /** `url`: a link to a public GitHub repository; the server reads its README. */
  | { kind: "repository"; url: string };

/** Body of `POST /api/classes`: make a class (ADR-0010, step L2). */
export interface CreateClassRequest {
  name: string;
  /** May be empty: a class can start with nothing. */
  resources: NewResource[];
  /** Required when the server has a start code set (ADR-0008 QST-OPEN-START = B). */
  startCode?: string;
}

/** Response of `POST /api/classes`. A refusal is `{ error }` with a 4xx or 5xx status instead. */
export interface CreateClassResponse {
  classId: string;
  /** The class's room. In phase 1 a class has one room, and its link is how people get in. */
  roomId: string;
}

/** Response of `GET /api/status` (public). */
export interface StatusResponse {
  /** Is the in-server agent answering right now? (Agent Rooms ADR-0009) */
  taOn: boolean;
  /** Does starting a conversation need a code? The code itself is never sent to the page. */
  startCodeRequired: boolean;
}

/** Response of `GET/POST /api/admin/settings` (owner only, Agent Rooms ADR-0009). */
export interface AdminSettingsResponse {
  taOn: boolean;
  /** False when the server has no model key configured (no OPENROUTER_KEY). */
  taAvailable: boolean;
  repliesToday: number;
  perDay: number;
  perRoomPerHour: number;
  /** US dollars spent on model calls today (UTC), or null when this server does not count them. */
  spentToday: number | null;
  /** The TA stops for the day when `spentToday` reaches this (ADR-0011). */
  dollarsPerDay: number;
  /** The models a person in a room may choose among, by id (ADR-0015). Never empty. */
  allowedModels: string[];
  /** The model that answers a person who has not chosen. Always one of `allowedModels`. */
  defaultModel: string;
  roomCount: number;
}
