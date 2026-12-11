// What the model call reports as used, which the server's daily limit in dollars counts
// (ADR-0011). OpenRouter itself is replaced here by its answer: the shapes below are the ones
// it returned in the model trial of 2026-12-11. That the real service still answers in this
// shape is checked only by the live tests, which cost money and are not part of the gate.
import { afterEach, describe, expect, it, vi } from "vitest";
import { openRouterReplier } from "./llm.ts";
import { callCost, type CallUsage } from "./prices.ts";

afterEach(() => vi.unstubAllGlobals());

/** Make the next call to OpenRouter come back with this body. */
function openRouterAnswers(body: object) {
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(body), { status: 200 }));
}

async function usageOfOneCall(model: string): Promise<CallUsage> {
  const seen: CallUsage[] = [];
  const reply = openRouterReplier({ apiKey: "not-a-real-key", model, onUsage: (usage) => void seen.push(usage) });
  await reply("instructions", [{ role: "user", content: "Mina: why the longest prefix?" }]);
  expect(seen).toHaveLength(1);
  return seen[0]!;
}

describe("what a model call reports as used", () => {
  it("passes on the token counts and the cost OpenRouter gives", async () => {
    openRouterAnswers({
      choices: [{ message: { content: "Because it is the most specific." }, finish_reason: "stop" }],
      usage: { prompt_tokens: 8317, completion_tokens: 2042, cost: 0.037054 },
    });
    expect(await usageOfOneCall("anthropic/claude-sonnet-5.5")).toEqual({
      model: "anthropic/claude-sonnet-5.5",
      promptTokens: 8317,
      completionTokens: 2042,
      reportedCost: 0.037054,
    });
  });

  it("estimates the tokens from the text when the answer carries no usage, so the call is never counted as free", async () => {
    openRouterAnswers({ choices: [{ message: { content: "Because it is the most specific." } }] });
    const usage = await usageOfOneCall("anthropic/claude-sonnet-5.5");
    expect(usage.reportedCost).toBeNull();
    expect(usage.promptTokens).toBeGreaterThan(10);
    expect(usage.completionTokens).toBeGreaterThan(5);
  });

  it("asks for the model named for that call, and reports the call under that model (ADR-0015)", async () => {
    // A person in a room may choose a dearer model than the default. The daily limit counts
    // a call by the model it reports, so a call to the chosen model must not be reported, and
    // priced, as the default one.
    const asked: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
      asked.push((JSON.parse(init.body) as { model: string }).model);
      return new Response(JSON.stringify({ choices: [{ message: { content: "ok" } }], usage: { prompt_tokens: 9000, completion_tokens: 2000 } }), { status: 200 });
    });
    const seen: CallUsage[] = [];
    const reply = openRouterReplier({ apiKey: "not-a-real-key", model: "anthropic/claude-sonnet-5.5", onUsage: (usage) => void seen.push(usage) });
    await reply("instructions", [{ role: "user", content: "Mina: why the longest prefix?" }], { model: "anthropic/claude-opus-5.5" });

    expect(asked).toEqual(["anthropic/claude-opus-5.5"]);
    expect(seen[0]!.model).toBe("anthropic/claude-opus-5.5");
    expect(callCost(seen[0]!)).toBeCloseTo(0.076, 6); // Opus: 9,000 × $4 + 2,000 × $20 per million; as Sonnet it would be 0.038
  });
});
