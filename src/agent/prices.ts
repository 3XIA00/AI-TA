// What a model call cost, for the server's own daily limit in dollars (ADR-0011).
//
// The key this project runs on cannot be given a spending limit at OpenRouter, so the
// server's count is the only cap there is. It therefore errs on the high side everywhere:
//   - OpenRouter reports a cost with each answer, but in the model trial it reported exactly 0
//     for every OpenAI call. So the reported figure is never trusted when it is lower than
//     token counts times list price.
//   - A model that is not in the list below is priced like the dearest one that is.
// The limit may then stop the TA a little early. It will not stop it late.
import { MODELS } from "../shared/models.ts";

/**
 * US dollars per million tokens (input, output), from OpenRouter's public model list on
 * 2026-12-11. The models and their prices are written once, in src/shared/models.ts, which
 * is also the list the owner chooses from (ADR-0015).
 */
export const LIST_PRICES: Record<string, readonly [number, number]> = Object.fromEntries(
  MODELS.map((m) => [m.id, [m.inputPrice, m.outputPrice] as const]),
);

/** For a model the list does not know: the dearest price on it. */
export const UNKNOWN_MODEL_PRICE: readonly [number, number] = [
  Math.max(...MODELS.map((m) => m.inputPrice)),
  Math.max(...MODELS.map((m) => m.outputPrice)),
];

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
