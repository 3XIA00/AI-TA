// The TA: it lives inside the room server, listening to the server-wide message event next to
// the WebSocket layer, and uses the model pieces in src/agent/.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md), where this was the "demo agent"
// (Agent Rooms ADR-0009). It is given the class's materials on every turn
// (src/agent/briefing.ts; ADR-0008 step 3, ADR-0010 step L2).
//
// Rules:
//   - Only while the owner's switch is on (SettingsStore.taOn).
//   - It joins a room on the first human message there.
//   - Never replies to agents (its own echo included), only to humans.
//   - Caps: N replies per room per hour, M per day overall, and D dollars per day overall
//     (ADR-0011: the key cannot carry a limit, so this one is the only cap on spending);
//     one notice when a cap is hit.
//   - Its first reply in a room tells people the hourly limit, once.
//   - When it answers (ADR-0010 step L3; the waiting and the "[no reply]" are taken from
//     Agent Rooms at 40ede5e, its ADR-0013):
//       1. It waits for a quiet moment: no new human message for `quietMs`, but never longer
//          than `maxWaitMs` after the first message it has not handled, so a busy room is
//          never starved. A message sent in two parts is then answered once.
//       2. One person in the room: it goes on to answer. Several people: a message that names
//          it is answered; otherwise a small model is asked whether to answer
//          (src/agent/reply-decision.ts), and "silent" ends the turn. If that small call
//          fails, it answers.
//       3. One call to the full model, which may still decline with "[no reply]".
//     One turn at a time per room; messages that arrive while it is writing get a turn of
//     their own afterwards.
//   - When the full model's call fails, it posts one plain note, so nobody waits for an
//     answer that is not coming.
//   - Which model writes an answer (ADR-0015): the one chosen by the person whose message is
//     the newest of those being answered, if the owner still offers it; otherwise the
//     owner's default. The answer is stored with the model that wrote it.
import type { ChatMessage, Participant } from "../shared/protocol.ts";
import { buildBriefing } from "../agent/briefing.ts";
import { buildConversation, isNoReply, READING_BUDGET_TOKENS } from "../agent/conversation.ts";
import { DEFAULT_MODEL, LlmError, type GenerateReply, type LlmErrorKind } from "../agent/llm.ts";
import { decisionPrompt, decisionTranscript, namesAssistant, saysSilent } from "../agent/reply-decision.ts";
import type { ModelOffer } from "../shared/models.ts";
import type { RoomService } from "./rooms.ts";
import { modelOffer, type SettingsStore } from "./settings.ts";

export interface TaOptions {
  name: string;
  /** The TA's instructions (src/agent/instructions.ts). The class's materials are added on each turn. */
  instructions: string;
  generateReply: GenerateReply;
  /**
   * The model that answers until the owner chooses a default on the owner page (ADR-0015).
   * Unset: the default in src/agent/llm.ts.
   */
  model?: string;
  /**
   * The small model that is asked, in a room with several people, whether the TA should
   * answer. Unset: the TA answers every message, as it did before step L3.
   */
  decideReply?: GenerateReply;
  /** Agent Rooms ADR-0009 QST-DEMO-CAPS = A */
  perRoomPerHour?: number;
  perDay?: number;
  /**
   * US dollars the model calls have cost today (src/server/spending.ts). Unset: only the
   * limits on the number of replies apply, as before ADR-0011.
   */
  spentToday?: () => Promise<number>;
  /**
   * The TA stops for the day once `spentToday` reaches this. It is the starting value: once
   * the owner sets a limit on the owner page, that one applies (OwnerSettings.dollarsPerDay).
   */
  dollarsPerDay?: number;
  /** Questions to the small model per room per hour. Past it, only a message that names the TA is answered. */
  decisionsPerRoomPerHour?: number;
  /** At most this many recent messages are fetched; of those, the budget decides. */
  historySize?: number;
  /** How much of the room the TA reads on each reply, in tokens (ADR-0014). */
  budgetTokens?: number;
  /** How long the room must be quiet before the TA answers. */
  quietMs?: number;
  /** The longest it waits for quiet, counted from the first message it has not handled. */
  maxWaitMs?: number;
  log?: (line: string) => void;
}

interface RoomTurnState {
  running: boolean;
  /** The pending wait for a quiet moment, if a turn is scheduled. */
  timer?: ReturnType<typeof setTimeout>;
  /** When the oldest message not yet handled arrived (for the `maxWaitMs` ceiling). */
  firstPendingAt?: number;
  /** The newest message a turn has dealt with, by answering or by deciding not to. */
  handledThrough?: bigint;
  /** When the small model was asked, within the last hour. */
  decisions: number[];
}

const HOUR = 60 * 60_000;

/** Failures that will not go away by trying again: the person who runs the page has to act. */
const NEEDS_THE_OWNER: LlmErrorKind[] = ["bad-key", "out-of-credit", "bad-request"];

export class TeachingAssistant {
  readonly #rooms: RoomService;
  readonly #settings: SettingsStore;
  readonly #o: Required<Omit<TaOptions, "decideReply" | "spentToday">> & Pick<TaOptions, "decideReply" | "spentToday">;
  readonly #turns = new Map<string, RoomTurnState>();
  /** "roomId:kind of notice" → when it was last posted (one per window). */
  readonly #noticeAt = new Map<string, number>();
  #unsubscribe: Array<() => void> = [];
  #stopped = false;

  constructor(rooms: RoomService, settings: SettingsStore, options: TaOptions) {
    this.#rooms = rooms;
    this.#settings = settings;
    // `??` per field, not `{ defaults, ...options }`: a spread lets an explicit `undefined`
    // overwrite the default, which turned the cost cap off silently (`n >= undefined` is
    // always false). Caught by ta.test.ts.
    this.#o = {
      ...options,
      model: options.model ?? DEFAULT_MODEL,
      perRoomPerHour: options.perRoomPerHour ?? 20,
      perDay: options.perDay ?? 300,
      dollarsPerDay: options.dollarsPerDay ?? 2,
      decisionsPerRoomPerHour: options.decisionsPerRoomPerHour ?? 60,
      historySize: options.historySize ?? 50,
      budgetTokens: options.budgetTokens ?? READING_BUDGET_TOKENS,
      quietMs: options.quietMs ?? 3_000,
      maxWaitMs: options.maxWaitMs ?? 15_000,
      log: options.log ?? ((l) => console.log(l)),
    };
  }

  get name(): string {
    return this.#o.name;
  }

  get limits() {
    return { perRoomPerHour: this.#o.perRoomPerHour, perDay: this.#o.perDay, dollarsPerDay: this.#dollarsPerDay() };
  }

  /** The owner page's value once the owner has set one; until then the one this server started with. */
  #dollarsPerDay(): number {
    return this.#settings.get().dollarsPerDay ?? this.#o.dollarsPerDay;
  }

  /** The models a person in a room may choose right now, and the default (ADR-0015). */
  get models(): ModelOffer {
    return modelOffer(this.#settings.get(), this.#o.model);
  }

  /**
   * The model for an answer to these messages: the choice of whoever wrote the newest of
   * them. A choice the owner no longer offers counts as no choice.
   */
  async #modelFor(waiting: ChatMessage[]): Promise<string> {
    const { offered, defaultModel } = this.models;
    const chosen = await this.#rooms.chosenModel(waiting.at(-1)!.participantId);
    return chosen && offered.includes(chosen) ? chosen : defaultModel;
  }

  /** US dollars spent on model calls today, or null when this server does not count them. */
  async spentToday(): Promise<number | null> {
    return this.#o.spentToday ? this.#o.spentToday() : null;
  }

  start(): void {
    this.#stopped = false;
    this.#unsubscribe.push(
      this.#rooms.onAnyMessage((m) => {
        if (m.kind === "human" && this.#settings.get().taOn) this.#requestTurn(m.roomId);
      }),
    );
  }

  /** Stop listening and drop the turns that were only waiting; a turn already running finishes. */
  stop(): void {
    this.#stopped = true;
    for (const off of this.#unsubscribe.splice(0)) off();
    for (const state of this.#turns.values()) {
      clearTimeout(state.timer);
      state.timer = undefined;
    }
  }

  /** Replies sent today across all rooms (for the admin page). */
  async repliesToday(): Promise<number> {
    return this.#rooms.countAgentMessages(this.name, startOfUtcDay());
  }

  /** Resolves when no turn is running or waiting in any room (tests, shutdown). */
  async idle(): Promise<void> {
    const busy = () => [...this.#turns.values()].some((t) => t.running || t.timer !== undefined);
    while (busy()) await new Promise((r) => setTimeout(r, 20));
  }

  // ---- turns ---------------------------------------------------------------------------

  /** A human spoke: start the wait for a quiet moment again, unless a turn is running. */
  #requestTurn(roomId: string) {
    let state = this.#turns.get(roomId);
    if (!state) this.#turns.set(roomId, (state = { running: false, decisions: [] }));
    state.firstPendingAt ??= Date.now();
    // While a turn runs, only note it: the end of the turn schedules the next one.
    if (!state.running) this.#schedule(roomId, state);
  }

  #schedule(roomId: string, state: RoomTurnState) {
    if (this.#stopped) return;
    clearTimeout(state.timer);
    const ceiling = (state.firstPendingAt ?? Date.now()) + this.#o.maxWaitMs - Date.now();
    const delay = Math.max(0, Math.min(this.#o.quietMs, ceiling));
    state.timer = setTimeout(() => void this.#run(roomId, state), delay);
  }

  async #run(roomId: string, state: RoomTurnState) {
    state.timer = undefined;
    state.firstPendingAt = undefined;
    state.running = true;
    await this.#turn(roomId, state).catch(this.#logError);
    state.running = false;
    // Messages arrived while I was writing: wait for quiet again, then another turn.
    if (state.firstPendingAt !== undefined) this.#schedule(roomId, state);
  }

  async #turn(roomId: string, state: RoomTurnState): Promise<void> {
    if (!this.#settings.get().taOn) return;
    const me = await this.#presence(roomId);

    const history = await this.#rooms.history(roomId, this.#o.historySize);
    // What is waiting for me: humans' messages that no earlier turn has dealt with. Not "is
    // the newest message a human's": a reply posted after a second message arrived was
    // written before it, and that rule left the second message unanswered (found in Agent
    // Rooms, its ADR-0013). After a restart nothing is remembered, so my last message in the
    // room stands in, once: from then on what I remember counts, so that a note of mine
    // ("I couldn't answer just now") does not make the question before it look answered.
    const mine = history.filter((m) => m.participantId === me.id).at(-1);
    const handled = (state.handledThrough ??= mine ? BigInt(mine.id) : 0n);
    const waiting = (m: ChatMessage) => m.kind === "human" && BigInt(m.id) > handled;
    if (!history.some(waiting)) return;
    const newest = BigInt(history.at(-1)!.id);

    if (!(await this.#withinLimits(roomId, me))) return;

    if (!(await this.#shouldAnswer(roomId, state, history, history.filter(waiting), me))) {
      state.handledThrough = newest;
      return;
    }

    // Show the model the room as I experienced it: messages my last reply had not read come
    // after that reply, even if they were stored before it. Otherwise the conversation could
    // end with my own reply, which the model cannot answer.
    const asExperienced = [...history.filter((m) => !waiting(m)), ...history.filter(waiting)];
    // By size, newest first (ADR-0014): an attached file or a row of drawings must not make
    // every later reply read, and pay for, all of it again.
    const conversation = buildConversation(asExperienced, me.id, this.#o.historySize, this.#o.budgetTokens);
    if (conversation.length === 0) return;
    // The instructions plus the class's materials (ADR-0010, step L2). Built on every turn,
    // so a change to the class's resources is used from the next reply on.
    const briefing = buildBriefing(this.#o.instructions, await this.#rooms.classMaterial(roomId));
    const model = await this.#modelFor(history.filter(waiting));
    let reply: string;
    try {
      reply = await this.#o.generateReply(briefing, conversation, { model });
    } catch (err) {
      const kind = err instanceof LlmError ? err.kind : undefined;
      this.#o.log(`TA: call to ${model} failed (${kind ?? "error"}: ${(err as Error).message}); not replying in ${roomId}`);
      // Not marked as handled: the next message brings a turn that answers this one too.
      if (kind && NEEDS_THE_OWNER.includes(kind)) {
        await this.#noticeOnce(roomId, "broken", me, HOUR,
          "(I can't answer right now, and sending again won't help: the person who runs this page has to fix something first. Your messages are saved.)");
      } else {
        await this.#noticeOnce(roomId, "failed", me, 2 * 60_000,
          "(I couldn't answer just now. Your message is saved: send another one in a moment and I'll answer both.)");
      }
      return;
    }
    state.handledThrough = newest;
    if (isNoReply(reply)) {
      this.#o.log(`TA: chose not to reply in ${roomId}`);
      return;
    }
    // Re-check after the (slow) model call: the owner may have switched it off in the meantime.
    if (!this.#settings.get().taOn) return;

    const firstInRoom = !history.some((m: ChatMessage) => m.participantId === me.id);
    const text = firstInRoom
      ? `${reply}\n\n(A note on limits: I can reply up to ${this.#o.perRoomPerHour} times an hour in this conversation.)`
      : reply;
    await this.#rooms.postMessage(me, text, undefined, model);
  }

  /**
   * Step 2 of "when it answers" above. "One person in the room" means one person has
   * written among the messages I read (the last `historySize`): someone who only watches
   * does not make the room a shared one.
   */
  async #shouldAnswer(
    roomId: string,
    state: RoomTurnState,
    history: ChatMessage[],
    waiting: ChatMessage[],
    me: Participant,
  ): Promise<boolean> {
    const decide = this.#o.decideReply;
    if (!decide) return true;
    const speakers = new Set(history.filter((m) => m.kind === "human").map((m) => m.participantId));
    if (speakers.size < 2) return true;
    if (waiting.some((m) => namesAssistant(m.body, this.name))) return true;

    state.decisions = state.decisions.filter((at) => at > Date.now() - HOUR);
    if (state.decisions.length >= this.#o.decisionsPerRoomPerHour) {
      this.#o.log(`TA: asked the small model ${state.decisions.length} times this hour in ${roomId}; answering only when named`);
      await this.#noticeOnce(roomId, "busy", me, HOUR,
        `(This room has been busy. For the next while I'll answer only messages that have "${this.name}" in them.)`);
      return false;
    }
    state.decisions.push(Date.now());
    try {
      const answer = await decide(decisionPrompt(this.name), decisionTranscript(history, me.id, this.name));
      if (!saysSilent(answer)) return true;
      this.#o.log(`TA: the small model said to stay silent in ${roomId}`);
      return false;
    } catch (err) {
      this.#o.log(`TA: the small model's call failed (${(err as Error).message}); answering in ${roomId}`);
      return true;
    }
  }

  /** My participant in this room, joining it on first use. */
  async #presence(roomId: string): Promise<Participant> {
    const me = (await this.#rooms.agentsIn(roomId)).find((a) => a.displayName === this.name);
    return me ?? (await this.#rooms.addAgentToRoom(roomId, this.name));
  }

  async #withinLimits(roomId: string, me: Participant): Promise<boolean> {
    const inRoom = await this.#rooms.countAgentMessages(this.name, new Date(Date.now() - HOUR), roomId);
    if (inRoom >= this.#o.perRoomPerHour) {
      await this.#noticeOnce(roomId, "hour", me, HOUR,
        `(I've reached my limit of ${this.#o.perRoomPerHour} replies an hour in this conversation. Your messages are saved; come back a bit later and we can continue.)`);
      return false;
    }
    // The limit in dollars (ADR-0011) is checked before any model is asked, the small one
    // included. One call can take the day's total a little past it; the next is refused.
    const spent = await this.spentToday();
    const today = await this.#rooms.countAgentMessages(this.name, startOfUtcDay());
    if (today >= this.#o.perDay || (spent !== null && spent >= this.#dollarsPerDay())) {
      await this.#noticeOnce(roomId, "day", me, 24 * HOUR,
        "(I've reached today's limit across the whole site. Your messages are saved; come back tomorrow and we can continue.)");
      return false;
    }
    return true;
  }

  async #noticeOnce(roomId: string, kind: string, me: Participant, windowMs: number, text: string) {
    const key = `${roomId}:${kind}`;
    const last = this.#noticeAt.get(key) ?? 0;
    if (Date.now() - last < windowMs) return;
    this.#noticeAt.set(key, Date.now());
    await this.#rooms.postMessage(me, text);
  }

  #logError = (err: unknown) => this.#o.log(`TA error: ${(err as Error).message}`);
}

function startOfUtcDay(): Date {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  return d;
}
