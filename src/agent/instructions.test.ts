// The instructions are put together from four files when the server starts. If one is
// missing, or a placeholder or a skill file's settings block leaks through, every reply the
// TA gives is affected and nothing else would say so.
import { describe, expect, it } from "vitest";
import { loadInstructions } from "./instructions.ts";

describe("the TA's instructions (ADR-0010, step L3)", () => {
  it("are the page's part with the TA's name, then the method and its two reference parts, and nothing else", async () => {
    const text = await loadInstructions("Ada");

    expect(text.startsWith("You are Ada, the teaching assistant of a class on a web page.")).toBe(true);
    expect(text).not.toContain("{{");
    // The settings block that opens SKILL.md is for the tool that loads skills, not for the TA.
    expect(text).not.toMatch(/^name: vibe-learn$/m);

    const order = [
      "## When to answer",
      "# Vibe Learn: help the learner build a model",
      "## Reference: Rules for drawing",
      '## Reference: Retelling and "quiz me"',
    ].map((heading) => text.indexOf(heading));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });
});
