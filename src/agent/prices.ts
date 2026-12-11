// What a model call cost, for the server's own daily limit in dollars (ADR-0011).
//
// The key this project runs on cannot be given a spending limit at OpenRouter, so the
// server's count is the only cap there is. It therefore errs on the high side everywhere:
//   - OpenRouter reports a cost with each answer, but in the model trial it reported exactly 0
//     for every OpenAI call. So the reported figure is never trusted when it is lower than
//     token counts times list price.
//   - A model that is not in the list below is priced like the dearest one that is.
// The limit may then stop the TA a little early. It will not stop it late.

/** US dollars per million tokens (input, output), from OpenRouter's public model list on 2026-12-11. */
export const LIST_PRICES: Record<string, readonly [number, number]> = {
  "anthropic/claude-haiku-5.5": [0.1, 0.5],
  "anthropic/claude-sonnet-5.5": [2, 10],
  "anthropic/claude-opus-5.5": [4, 20],
  "openai/gpt-6-luna": [0.1, 0.5],
  "openai/gpt-6.1-terra": [1, 5],
  "openai/gpt-6.2-sol": [2, 10],
  "openai/gpt-6.3-astra": [8, 40],
  "google/gemini-4-hydrogen": [1.5, 7.5],
  "google/gemini-4-neon": [3, 15],
  "google/gemini-4-carbon": [4, 20],
};

/** For a model the list does not know: the dearest price on it. */
export const UNKNOWN_MODEL_PRICE: readonly [number, number] = [8, 40];

export interface CallUsage {
  model: string;
  promptTokens: number;
  completionTokens: number;
  /** What OpenRouter said the call cost, when it said. */
  reportedCost: number | null;
}

/** The cost in US dollars that the daily limit counts for one call. */
export function callCost(usage: CallUsage): number {
  const [input, output] = LIST_PRICES[usage.model] ?? UNKNOWN_MODEL_PRICE;
  const byListPrice = (usage.promptTokens * input + usage.completionTokens * output) / 1e6;
  return Math.max(usage.reportedCost ?? 0, byListPrice);
}
