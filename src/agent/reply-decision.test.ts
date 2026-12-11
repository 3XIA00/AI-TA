// The parts of "should the TA answer?" that are decided without a model (ADR-0010, step L3).
// A mistake here is either a learner who named the TA and got silence, or a TA that answers
// every message containing the letters "ta".
import { describe, expect, it } from "vitest";
import type { ChatMessage } from "../shared/protocol.ts";
import { DECISION_MESSAGE_CHARS, decisionTranscript, namesAssistant, saysSilent } from "./reply-decision.ts";

describe("naming the TA", () => {
  it("finds the name as a word of its own, in any letter case", () => {
    expect(namesAssistant("TA, why does the longest prefix win?", "TA")).toBe(true);
    expect(namesAssistant("can you explain that again, ta?", "TA")).toBe(true);
    expect(namesAssistant("@TA what is a default route", "TA")).toBe(true);
  });

  it("does not find it inside other words", () => {
    expect(namesAssistant("the forwarding table has four rows of data", "TA")).toBe(false);
    expect(namesAssistant("Mina, lunch at 12?", "TA")).toBe(false);
  });

  it("finds it in Chinese text, where no spaces separate words", () => {
    expect(namesAssistant("我想问TA一个问题", "TA")).toBe(true);
    expect(namesAssistant("TA，为什么选最长的前缀？", "TA")).toBe(true);
  });

  it("works when the owner gave the TA a name with punctuation in it", () => {
    expect(namesAssistant("Prof. K (bot), are you there?", "Prof. K (bot)")).toBe(true);
    expect(namesAssistant("Profs K and L", "Prof. K (bot)")).toBe(false);
  });
});

describe("reading the small model's answer", () => {
  it("stays silent only on a clear answer, however it is dressed", () => {
    expect(saysSilent("SILENT")).toBe(true);
    expect(saysSilent("Silent.")).toBe(true);
    expect(saysSilent("REPLY")).toBe(false);
  });

  it("replies when the answer is unclear or empty: a wrong reply costs less than a learner left waiting", () => {
    expect(saysSilent("")).toBe(false);
    expect(saysSilent("It could be SILENT, but I would REPLY")).toBe(false);
    expect(saysSilent("I'm not sure.")).toBe(false);
  });
});

describe("what the small model is shown", () => {
  it("cuts a long pasted message, so the question that decides is cheap whatever people paste", () => {
    const pasted: ChatMessage = {
      id: "1",
      roomId: "room",
      participantId: "p1",
      displayName: "Mina",
      kind: "human",
      body: "x".repeat(20_000),
      createdAt: new Date().toISOString(),
    };
    const [turn] = decisionTranscript([pasted], "ta-1", "TA");
    expect(turn!.content.length).toBeLessThan(DECISION_MESSAGE_CHARS + 200);
    expect(turn!.content).toContain("Mina: xxx");
  });

  it("names an attached file without its text, so a file sent alone is not an empty line (ADR-0014)", () => {
    // In a shared room the small model is asked whether the newest messages are meant for the
    // TA. A file sent with nothing typed would otherwise reach it as "Mina: " and nothing.
    const file: ChatMessage = {
      id: "2",
      roomId: "room",
      participantId: "p1",
      displayName: "Mina",
      kind: "human",
      body: "",
      attachment: { name: "lecture-7.md", text: "y".repeat(50_000) },
      createdAt: new Date().toISOString(),
    };
    const [turn] = decisionTranscript([file], "ta-1", "TA");
    expect(turn!.content).toContain("Mina: [attached a file: lecture-7.md]");
    expect(turn!.content).not.toContain("yyy");
  });
});
