// The model call: the only file that knows about OpenRouter (Agent Rooms ADR-0006 QST-LLM-CLIENT = A).
//
// A plain `fetch` to OpenRouter's chat-completions endpoint, so every byte sent to the model
// and every failure it can produce is visible here. Each failure becomes an LlmError with a
// `kind`, so the harness can explain it in one line instead of crashing.
import type { ConversationTurn } from "./conversation.ts";
import type { CallUsage } from "./prices.ts";

export const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
/** The model that teaches: chosen by 3XIA00 after the model trial (ADR-0011, QST-DEFAULT-MODEL = B). */
export const DEFAULT_MODEL = "anthropic/claude-sonnet-5.5";
/** The small model asked whether the TA should answer in a shared room (ADR-0010, ADR-0011). */
export const DEFAULT_DECISION_MODEL = "anthropic/claude-haiku-5.5";

export type LlmErrorKind =
  | "bad-key" // 401: OPENROUTER_KEY wrong or revoked
  | "out-of-credit" // 402: the $10 is used up
  | "rate-limited" // 429: too many requests; try again shortly
  | "provider-down" // 5xx / 502 / 503: OpenRouter or Anthropic having trouble
  | "bad-request" // other 4xx: our request is malformed (a bug on our side)
  | "network" // couldn't reach OpenRouter, or it took too long
  | "empty-reply"; // 200 OK but no text came back

export class LlmError extends Error {
  readonly kind: LlmErrorKind;
  readonly status: number | undefined;
  // Plain fields rather than constructor-parameter shorthand: that shorthand is TypeScript-only
  // runtime syntax, which Node's native type stripping can't run (`npm start` runs the .ts
  // files directly with Node).
  constructor(kind: LlmErrorKind, message: string, status?: number) {
    super(message);
    this.name = "LlmError";
    this.kind = kind;
    this.status = status;
  }
}

export interface LlmConfig {
  apiKey: string;
  model?: string;
  /** Default "low" (Agent Rooms ADR-0003 QST-AGENT-MODEL). */
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  timeoutMs?: number;
  /**
   * Told what every answered call used, before the reply is handed back, so the server can
   * count the cost (ADR-0011). A failure in it is the caller's to handle: it is awaited.
   */
  onUsage?: (usage: CallUsage) => void | Promise<void>;
}

/** What may differ from one call to the next. */
export interface ReplyOptions {
  /** The model for this call (ADR-0015: a person in a room may choose it). Unset: the config's. */
  model?: string;
}

/** Signature the harness depends on: conversation in, reply text out, may throw LlmError. */
export type GenerateReply = (
  system: string,
  conversation: ConversationTurn[],
  options?: ReplyOptions,
) => Promise<string>;

export function openRouterReplier(config: LlmConfig): GenerateReply {
  return async (system, conversation, options) => {
    const body = {
      model: options?.model ?? config.model ?? DEFAULT_MODEL,
      messages: [{ role: "system", content: system }, ...conversation],
      max_tokens: config.maxTokens ?? 1000,
      reasoning_effort: config.effort ?? "low",
    };

    let res: Response;
    let text: string;
    try {
      res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
          "Content-Type": "application/json",
          // Optional attribution headers OpenRouter shows on its dashboard.
          "X-Title": "AI-TA",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.timeoutMs ?? 60_000),
      });
      // Inside the same try: the time can run out while the answer is still arriving.
      text = await res.text();
    } catch (err) {
      // A call that ran out of time was sent, and the model has been working on it, so it may
      // be billed although no answer came. It is counted at the most it can have cost: the
      // count of what was spent is the only spending limit the key has (ADR-0011), and a slow
      // model that a person chose (ADR-0015) would otherwise spend without being counted.
      // A call that never reached OpenRouter is not counted: nothing was sent.
      if ((err as Error).name === "TimeoutError") {
        await config.onUsage?.({
          model: body.model,
          promptTokens: Math.ceil(JSON.stringify(body.messages).length / 3),
          completionTokens: body.max_tokens,
          reportedCost: null,
        });
        throw new LlmError("network", `OpenRouter did not answer within ${Math.round((config.timeoutMs ?? 60_000) / 1000)} seconds.`);
      }
      throw new LlmError("network", `Couldn't reach OpenRouter: ${(err as Error).message}`);
    }

    if (!res.ok) {
      const detail = errorDetail(text);
      throw new LlmError(kindFor(res.status), `OpenRouter ${res.status}: ${detail}`, res.status);
    }

    let data: {
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
      error?: { message?: string };
    };
    try {
      data = JSON.parse(text);
    } catch {
      throw new LlmError("provider-down", `OpenRouter returned non-JSON: ${text.slice(0, 200)}`);
    }
    // OpenRouter can report an upstream failure inside a 200 response.
    if (data.error) throw new LlmError("provider-down", `OpenRouter: ${data.error.message ?? "unknown error"}`);
    const reply = data.choices?.[0]?.message?.content?.trim();
    // Counted before the empty-reply check: a call that came back empty was still paid for.
    // If the answer carries no token counts, they are estimated from the text, at 3
    // characters a token, which is on the high side for English.
    await config.onUsage?.({
      model: body.model,
      promptTokens: data.usage?.prompt_tokens ?? Math.ceil(JSON.stringify(body.messages).length / 3),
      completionTokens: data.usage?.completion_tokens ?? Math.ceil((reply?.length ?? 0) / 3),
      reportedCost: typeof data.usage?.cost === "number" ? data.usage.cost : null,
    });
    if (!reply) throw new LlmError("empty-reply", "The model returned no text.");
    return reply;
  };
}

function kindFor(status: number): LlmErrorKind {
  if (status === 401) return "bad-key";
  if (status === 402) return "out-of-credit";
  if (status === 429) return "rate-limited";
  if (status >= 500) return "provider-down";
  return "bad-request";
}

function errorDetail(text: string): string {
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    return parsed.error?.message ?? text.slice(0, 200);
  } catch {
    return text.slice(0, 200);
  }
}
