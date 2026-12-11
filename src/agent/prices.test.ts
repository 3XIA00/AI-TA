// The daily limit in dollars is the only cap on a key that cannot carry one (ADR-0011), so
// what one call is counted as must never come out too low.
import { describe, expect, it } from "vitest";
import { callCost } from "./prices.ts";

describe("what one model call is counted as", () => {
  it("uses the cost OpenRouter reports when it is the higher figure", () => {
    const cost = callCost({ model: "anthropic/claude-sonnet-5.5", promptTokens: 8_000, completionTokens: 2_000, reportedCost: 0.05 });
    expect(cost).toBe(0.05); // list price would say 0.036
  });

  it("counts by list price when OpenRouter reports 0, as it did for every OpenAI call in the model trial", () => {
    const cost = callCost({ model: "openai/gpt-6.2-sol", promptTokens: 6_251, completionTokens: 585, reportedCost: 0 });
    expect(cost).toBeCloseTo(0.018352, 6);
  });

  it("counts by list price when no cost is reported at all", () => {
    const cost = callCost({ model: "anthropic/claude-haiku-5.5", promptTokens: 8_000, completionTokens: 2_000, reportedCost: null });
    expect(cost).toBeCloseTo(0.0018, 6);
  });

  it("prices a model it does not know like the dearest it knows, so a new AGENT_MODEL cannot slip under the limit", () => {
    const cost = callCost({ model: "someone/brand-new-model", promptTokens: 10_000, completionTokens: 1_000, reportedCost: null });
    expect(cost).toBeCloseTo(0.12, 6);
  });
});
