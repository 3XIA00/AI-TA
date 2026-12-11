// Does the TA now answer several questions in parts? A check against the real model.
//
// Context (ADR-0012). In the TA's first real conversation, three questions in one message
// were squeezed into one reply. A rule was added to the vibe-learn skill and the page
// instructions were changed. Whether the model follows them can only be seen by asking it.
// 3XIA00 allowed up to 2 US dollars for this on 2026-12-11 ("You can run some tests to see
// the respond from model. The limitation of the test is 2 dollars maximum.").
//
// What it does: builds the TA's prompt exactly as the server does (the real instructions, a
// class with no resources, the same model settings as src/server/index.ts) and plays three
// conversations, each reply being fed back as the room's history:
//   A, twice (models vary from run to run): the conversation from the screenshots, then
//      "next" twice.
//        1. "I would like to learn what is recursive function"
//        2. "then what is a dynamic programming? which one is better? How do I know which
//            one to choose?"                      <- should come in parts
//        3. "next"                                <- should be the next part, not a repeat
//        4. "next"
//   B, once: after the same first exchange, two small questions that share one model:
//        "what exactly is a base case, and what happens if I forget it?"
//                                                 <- should be answered together
// The learner is called Mina here; no real name is sent.
//
// It writes transcript.md under scripts/ephemeral/out/2026-12-11-parts-check/ (ignored by
// git) and prints, per reply, its length, how many terms it put in bold and what it cost.
// It refuses to start a call once the estimated total has passed BUDGET_USD.
//
// Run:  npx tsx scripts/ephemeral/2026-12-11-parts-check.ts
//
// Used twice on 2026-12-11: 18 calls, 0.48 dollars in all (about 2 to 3 cents a reply).
// Outcome, recorded in ADR-0012:
//   - First wording of the rule ("do the questions share one model?"): the model judged that
//     the three questions do, and answered them in one reply with four new terms (dynamic
//     programming, overlapping subproblems, memoization, tabulation). Examples were worked in
//     full, unlike in the screenshots, but nothing was put off.
//   - Sharper wording ("one reply teaches one new idea; a second set of terms or a second
//     example is a second part"): in both runs the reply answered all three questions with one
//     idea and three terms, and tabulation moved to the next part (one run offered it by name:
//     'Say "next" if you want that'). Optimal substructure came third, with its own example.
//   - B, the two small questions: answered together in both wordings, as wanted.
//   - Found on the way: "my wording may differ from your course's" came back in every reply
//     because src/agent/briefing.ts told the model to say it, on every turn. After the fix it
//     appeared once per conversation. The model wrote its examples between ``` lines whatever
//     the page instructions said, so the page now shows those in fixed-width type.
//   - Not checked after the last change: the wording about "next" without an answer (the model
//     had written 'Mina said "next" without answering').
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildBriefing } from "../../src/agent/briefing.ts";
import type { ConversationTurn } from "../../src/agent/conversation.ts";
import { loadInstructions } from "../../src/agent/instructions.ts";
import { DEFAULT_MODEL, openRouterReplier } from "../../src/agent/llm.ts";
import { callCost, type CallUsage } from "../../src/agent/prices.ts";
import { loadEnv } from "../../src/server/db.ts";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "out", "2026-12-11-parts-check");
/** 3XIA00 allowed 2. */
const BUDGET_USD = 1.5;

const FIRST = "I would like to learn what is recursive function";
const THREE = "then what is a dynamic programming? which one is better? How do I know which one to choose?";
const TWO_SMALL = "what exactly is a base case, and what happens if I forget it?";

let spent = 0;

interface Reply {
  asked: string;
  text: string;
  usage: CallUsage | null;
  cost: number;
}

async function main() {
  loadEnv();
  const apiKey = process.env.OPENROUTER_KEY?.trim();
  if (!apiKey) {
    console.error("No OPENROUTER_KEY in .env: nothing was called.");
    process.exitCode = 1;
    return;
  }
  const briefing = buildBriefing(await loadInstructions("TA"), { name: "Test class", resources: [] });

  /** One learner message, answered with the room's history so far; the answer joins the history. */
  async function ask(history: ConversationTurn[], message: string): Promise<Reply> {
    if (spent >= BUDGET_USD) throw new Error(`stopped: the estimated total passed ${BUDGET_USD} dollars`);
    let usage: CallUsage | null = null;
    // The same settings as the TA in src/server/index.ts.
    const reply = openRouterReplier({
      apiKey: apiKey!,
      model: DEFAULT_MODEL,
      effort: "medium",
      maxTokens: 3000,
      timeoutMs: 120_000,
      onUsage: (u) => void (usage = u),
    });
    history.push({ role: "user", content: `Mina: ${message}` });
    const text = await reply(briefing, history);
    history.push({ role: "assistant", content: text });
    const cost = usage ? callCost(usage) : 0;
    spent += cost;
    return { asked: message, text, usage, cost };
  }

  async function play(messages: string[], history: ConversationTurn[] = []): Promise<Reply[]> {
    const replies: Reply[] = [];
    for (const m of messages) replies.push(await ask(history, m));
    return replies;
  }

  const runs: Array<{ title: string; replies: Reply[] }> = [];
  const [a1, a2] = await Promise.all([play([FIRST, THREE, "next", "next"]), play([FIRST, THREE, "next", "next"])]);
  runs.push({ title: "A, run 1: three questions at once, then next, next", replies: a1! });
  runs.push({ title: "A, run 2: the same again", replies: a2! });
  // B starts from run 1's first exchange, so the first question is not paid for a third time.
  const b = await play([TWO_SMALL], [
    { role: "user", content: `Mina: ${FIRST}` },
    { role: "assistant", content: a1![0]!.text },
  ]);
  runs.push({ title: "B: two small questions that share one model (after A run 1's first answer)", replies: b });

  mkdirSync(OUT, { recursive: true });
  const lines: string[] = ["# Parts check, 2026-12-11", "", `Model: ${DEFAULT_MODEL}. Total: $${spent.toFixed(4)}.`, ""];
  for (const run of runs) {
    lines.push(`## ${run.title}`, "");
    console.log(`\n${run.title}`);
    for (const r of run.replies) {
      const bold = [...r.text.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]);
      const out = r.usage?.completionTokens ?? 0;
      console.log(
        `  ${JSON.stringify(r.asked.slice(0, 40)).padEnd(44)} ${String(r.text.length).padStart(5)} chars, ${String(r.text.split("\n").length).padStart(3)} lines, ` +
          `${bold.length} bold, ${out} tokens out${out >= 2950 ? " (CUT at the limit?)" : ""}, $${r.cost.toFixed(4)}`,
      );
      lines.push(`**Mina:** ${r.asked}`, "", `**TA** (${r.text.length} characters, bold: ${bold.join(", ") || "none"}, $${r.cost.toFixed(4)}):`, "", "```text", r.text, "```", "");
    }
  }
  writeFileSync(join(OUT, "transcript.md"), lines.join("\n"));
  console.log(`\ntotal $${spent.toFixed(4)}; wrote ${join(OUT, "transcript.md")}`);
}

await main();
