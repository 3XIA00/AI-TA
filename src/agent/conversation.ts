// What the model sees: room messages turned into a chat conversation (Agent Rooms ADR-0006).
//
// The model has no memory of its own. On every reply the harness re-sends this conversation,
// and the model "remembers" exactly what's in it. This is the one place that decides what
// goes in, so a future phase can change the window or add compression (Agent Rooms ADR-0006
// QST-HISTORY-WINDOW: "make sure the code is flexible").
import type { ChatMessage } from "../shared/protocol.ts";

/**
 * What the model answers when it judges that nothing should be posted: "part 1 of 2", or
 * people plainly talking to each other. The page instructions say when; the TA then posts
 * nothing. Taken from Agent Rooms (its ADR-0013, QST-WHEN-TO-ANSWER = D; see ATTRIBUTION.md).
 */
export const NO_REPLY = "[no reply]";

/** Tolerant of the ways a model dresses the phrase up: code marks, a full stop, capitals. */
export function isNoReply(reply: string): boolean {
  return reply.trim().replace(/^`+|`+$/g, "").replace(/\.$/, "").trim().toLowerCase() === NO_REPLY;
}

export interface ConversationTurn {
  role: "user" | "assistant";
  content: string;
}

/**
 * A message as the model reads it: its text, then the attached file's text if there is one,
 * marked so the model knows where the file begins and ends (ADR-0014; from Agent Rooms).
 */
export function messageText(m: ChatMessage): string {
  if (!m.attachment) return m.body;
  const file = `[Attached file: ${m.attachment.name}]\n${m.attachment.text}\n[End of file: ${m.attachment.name}]`;
  return m.body ? `${m.body}\n\n${file}` : file;
}

/**
 * How much of the room the TA reads on each reply (ADR-0014). Agent Rooms reads 60,000
 * tokens on a model that costs a twentieth of the TA's default; here 30,000 tokens, about
 * 100,000 characters of English, is at most 6 cents of reading a reply on Claude Sonnet 5.5.
 * A dearer model that a learner chooses (ADR-0015) reads the same amount at its own price.
 */
export const READING_BUDGET_TOKENS = 30_000;

/**
 * A rough token count, good enough for a budget: about 4 characters per token for Latin
 * text, but about 1 per character for Chinese, Japanese, emoji and other non-ASCII text,
 * which is split far more finely. Errs high, so the budget is not exceeded by much.
 */
export function estimateTokens(text: string): number {
  let ascii = 0;
  let other = 0;
  for (const ch of text) {
    if (ch.charCodeAt(0) < 128) ascii++;
    else other++;
  }
  return Math.ceil(ascii / 4) + other;
}

/**
 * The newest messages that fit in `budgetTokens`, oldest first. The newest message is always
 * included whole, even when it alone is over the budget: it is the one being answered.
 */
export function withinBudget(messages: ChatMessage[], budgetTokens: number): ChatMessage[] {
  let used = 0;
  let start = messages.length;
  while (start > 0) {
    const m = messages[start - 1]!;
    const cost = estimateTokens(m.displayName) + estimateTokens(messageText(m)) + 4;
    if (start < messages.length && used + cost > budgetTokens) break;
    used += cost;
    start--;
  }
  return messages.slice(start);
}

/**
 * Map room messages to model turns: my own messages are `assistant`; everyone else's are
 * `user`, written "Name: text" so the model knows who's speaking. Consecutive messages with
 * the same role are merged (two quick lines from a friend become one turn), because chat APIs
 * expect user and assistant turns to alternate. Only the last `windowSize` messages are used,
 * and of those only the newest that fit `budgetTokens` (when given).
 */
export function buildConversation(
  messages: ChatMessage[],
  myParticipantId: string,
  windowSize: number,
  budgetTokens = Infinity,
): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  for (const m of withinBudget(messages.slice(-windowSize), budgetTokens)) {
    const role = m.participantId === myParticipantId ? "assistant" : "user";
    const content = role === "assistant" ? messageText(m) : `${m.displayName}: ${messageText(m)}`;
    const last = turns.at(-1);
    if (last?.role === role) last.content += `\n${content}`;
    else turns.push({ role, content });
  }
  // A conversation must start with the user; drop a leading reply whose prompt fell out of
  // the window.
  while (turns[0]?.role === "assistant") turns.shift();
  return turns;
}
