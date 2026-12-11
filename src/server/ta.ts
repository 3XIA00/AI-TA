// The TA: it lives inside the room server, listening to the server-wide message event next to
// the WebSocket layer, and uses the model pieces in src/agent/.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md), where this was the "demo agent"
// (Agent Rooms ADR-0009). Since ADR-0008 of this repository it is given the student's project
// on every turn (src/agent/briefing.ts).
//
// Rules:
//   - Only while the owner's switch is on (SettingsStore.taOn).
//   - It joins a conversation on the first human message there.
//   - Never replies to agents (its own echo included), only to humans.
//   - Caps: N replies per conversation per hour, M per day overall; one notice when a cap is hit.
//   - Its first reply in a conversation tells the student the hourly limit, once.
import type { ChatMessage, Participant } from "../shared/protocol.ts";
import { buildBriefing } from "../agent/briefing.ts";
import { buildConversation } from "../agent/conversation.ts";
import { LlmError, type GenerateReply } from "../agent/llm.ts";
import type { RoomService } from "./rooms.ts";
import type { SettingsStore } from "./settings.ts";

export interface TaOptions {
  name: string;
  /** The TA's instructions (ADR-0005). The student's project is added to them on each turn. */
  instructions: string;
  generateReply: GenerateReply;
  /** Agent Rooms ADR-0009 QST-DEMO-CAPS = A */
  perRoomPerHour?: number;
  perDay?: number;
  historySize?: number;
  log?: (line: string) => void;
}

interface RoomTurnState {
  running: boolean;
  requested: boolean;
  done: Promise<void>;
}

export class TeachingAssistant {
  readonly #rooms: RoomService;
  readonly #settings: SettingsStore;
  readonly #o: Required<TaOptions>;
  readonly #turns = new Map<string, RoomTurnState>();
  /** roomId → when the last "I've hit my limit" notice was posted (one per window). */
  readonly #limitNoticeAt = new Map<string, number>();
  #unsubscribe: Array<() => void> = [];

  constructor(rooms: RoomService, settings: SettingsStore, options: TaOptions) {
    this.#rooms = rooms;
    this.#settings = settings;
    // `??` per field, not `{ defaults, ...options }`: a spread lets an explicit `undefined`
    // overwrite the default, which turned the cost cap off silently (`n >= undefined` is
    // always false). Caught by ta.test.ts.
    this.#o = {
      ...options,
      perRoomPerHour: options.perRoomPerHour ?? 20,
      perDay: options.perDay ?? 300,
      historySize: options.historySize ?? 50,
      log: options.log ?? ((l) => console.log(l)),
    };
  }

  get name(): string {
    return this.#o.name;
  }

  get limits() {
    return { perRoomPerHour: this.#o.perRoomPerHour, perDay: this.#o.perDay };
  }

  start(): void {
    this.#unsubscribe.push(
      this.#rooms.onAnyMessage((m) => {
        if (m.kind === "human" && this.#settings.get().taOn) this.#requestTurn(m.roomId);
      }),
    );
  }

  stop(): void {
    for (const off of this.#unsubscribe.splice(0)) off();
  }

  /** Replies sent today across all rooms (for the admin page). */
  async repliesToday(): Promise<number> {
    return this.#rooms.countAgentMessages(this.name, startOfUtcDay());
  }

  /** Resolves when no turn is running or queued in any room (tests, shutdown). */
  async idle(): Promise<void> {
    await Promise.all([...this.#turns.values()].map((t) => t.done));
  }

  // ---- turns ---------------------------------------------------------------------------

  /** One turn at a time per room; messages during a turn cause exactly one more. */
  #requestTurn(roomId: string) {
    const state = this.#turns.get(roomId);
    if (state?.running) {
      state.requested = true;
      return;
    }
    const next: RoomTurnState = { running: true, requested: false, done: Promise.resolve() };
    this.#turns.set(roomId, next);
    next.done = (async () => {
      do {
        next.requested = false;
        await this.#turn(roomId).catch(this.#logError);
      } while (next.requested);
      next.running = false;
    })();
  }

  async #turn(roomId: string): Promise<void> {
    if (!this.#settings.get().taOn) return;
    const me = await this.#presence(roomId);

    const history = await this.#rooms.history(roomId, this.#o.historySize);
    const last = history.at(-1);
    // Answer only if the newest message is a human's (my reply already covers earlier ones).
    if (!last || last.kind !== "human") return;

    if (!(await this.#withinLimits(roomId, me))) return;

    const conversation = buildConversation(history, me.id, this.#o.historySize);
    if (conversation.length === 0) return;
    // The instructions plus the student's project, as it was last read (ADR-0008, step 3).
    // Built on every turn, so a re-read of the repository is used from the next reply on.
    const [room, snapshot] = await Promise.all([this.#rooms.roomInfo(roomId), this.#rooms.latestSnapshot(roomId)]);
    const briefing = buildBriefing(
      this.#o.instructions,
      room.repo && snapshot ? { ...room.repo, ...snapshot } : null,
    );
    let reply: string;
    try {
      reply = await this.#o.generateReply(briefing, conversation);
    } catch (err) {
      const why = err instanceof LlmError ? `${err.kind}: ${err.message}` : (err as Error).message;
      this.#o.log(`TA: model call failed (${why}); not replying in ${roomId}`);
      return;
    }
    // Re-check after the (slow) model call: the owner may have switched it off in the meantime.
    if (!this.#settings.get().taOn) return;

    const firstInRoom = !history.some((m: ChatMessage) => m.participantId === me.id);
    const text = firstInRoom
      ? `${reply}\n\n(A note on limits: I can reply up to ${this.#o.perRoomPerHour} times an hour in this conversation.)`
      : reply;
    await this.#rooms.postMessage(me, text);
  }

  /** My participant in this room, joining it on first use. */
  async #presence(roomId: string): Promise<Participant> {
    const me = (await this.#rooms.agentsIn(roomId)).find((a) => a.displayName === this.name);
    return me ?? (await this.#rooms.addAgentToRoom(roomId, this.name));
  }

  async #withinLimits(roomId: string, me: Participant): Promise<boolean> {
    const hourAgo = new Date(Date.now() - 60 * 60_000);
    const inRoom = await this.#rooms.countAgentMessages(this.name, hourAgo, roomId);
    if (inRoom >= this.#o.perRoomPerHour) {
      await this.#noticeOnce(roomId, me, 60 * 60_000,
        `(I've reached my limit of ${this.#o.perRoomPerHour} replies an hour in this conversation. Your messages are saved; come back a bit later and we can continue.)`);
      return false;
    }
    const today = await this.#rooms.countAgentMessages(this.name, startOfUtcDay());
    if (today >= this.#o.perDay) {
      await this.#noticeOnce(roomId, me, 24 * 60 * 60_000,
        "(I've used up today's replies across the whole site. Your messages are saved; come back tomorrow and we can continue.)");
      return false;
    }
    return true;
  }

  async #noticeOnce(roomId: string, me: Participant, windowMs: number, text: string) {
    const last = this.#limitNoticeAt.get(roomId) ?? 0;
    if (Date.now() - last < windowMs) return;
    this.#limitNoticeAt.set(roomId, Date.now());
    await this.#rooms.postMessage(me, text);
  }

  #logError = (err: unknown) => this.#o.log(`TA error: ${(err as Error).message}`);
}

function startOfUtcDay(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}
