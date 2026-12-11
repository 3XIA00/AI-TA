// Context (ADR-0013, step L4 of ADR-0010): does the real model draw when it should, and does
// the page show what it draws? 3XIA00 allowed 1 US dollar for this ("Yes, you may start L4
// with 1 dollar budget for a live check").
//
// It asks the TA a few questions with the server's exact prompt and settings, as a learner
// called Mina, in separate small conversations:
//   A  a process with a shape (the call stack of factorial(3)), then a wrong idea about it
//   B  a definition, where no drawing is wanted
//   C  a class with pasted notes: binary search for a value, step by step
//   D  a question in Chinese, to see the width of Chinese text in a drawing
//   E  a structure with a before and an after (inserting into a linked list)
//   F  the three questions at once from ADR-0012, to see that the answer is still in parts
// Every drawing goes through the page's own cleaner (src/client/drawing.ts). The answers are
// then rendered with the page's own component and style sheet into two files that open in a
// browser, one in light and one in dark:
//   scripts/ephemeral/out/2026-12-11-drawing-check/preview-light.html and preview-dark.html
// next to transcript.md and replies.json. That folder is git-ignored.
//
// Before every call it sets aside the most one call can cost (8,000 output tokens), and it
// stops when that would pass the allowance, so the total cannot go over 1 dollar.
//
// Used once with the model on 2026-12-11: 8 calls, 0.28 dollars (2.4 to 5 cents a reply), and
// several times with --preview. Pictures of the case pages were taken with Chrome on the
// Windows side (--headless=new --window-size=760,2600 --screenshot=...). Outcome, in ADR-0013:
//   - It drew for A (first question), C, E and F's second question, and not for the wrong
//     idea, the definition, the Chinese question (a table instead) or F's first question.
//   - All four drawings passed the cleaner with nothing removed, used only the allowed
//     colours, and were readable in light and in dark. None came near the output limit.
//   - One flaw: arrowheads in ink on coloured lines (E). A sentence was added to the page
//     instructions afterwards and has not been tried.
//   - F: the three questions still got one idea with three terms, and the next was offered.
//
// Run:  npx tsx scripts/ephemeral/2026-12-11-drawing-check.tsx            (calls the model)
//       npx tsx scripts/ephemeral/2026-12-11-drawing-check.tsx --preview  (no call: renders
//                                                the saved answers again, after a style change)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React from "react"; // this file is outside tsconfig's "include", so its JSX is the classic kind
import { renderToStaticMarkup } from "react-dom/server";
import { buildBriefing } from "../../src/agent/briefing.ts";
import type { ConversationTurn } from "../../src/agent/conversation.ts";
import { loadInstructions } from "../../src/agent/instructions.ts";
import { DEFAULT_MODEL, openRouterReplier } from "../../src/agent/llm.ts";
import { callCost, type CallUsage } from "../../src/agent/prices.ts";
import { cleanDrawing } from "../../src/client/drawing.ts";
import { TaMessage } from "../../src/client/TaMessage.tsx";
import { loadEnv } from "../../src/server/db.ts";

(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM("").window.DOMParser;

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "2026-12-11-drawing-check");
/** 3XIA00 allowed 1. */
const ALLOWED_USD = 1;
/** The most one call can cost: about 9,000 tokens in and 8,000 out at Sonnet 5.5's list price. */
const ONE_CALL_AT_MOST = 0.15;
const MAX_TOKENS = 8000; // as in src/server/index.ts

const NOTES = `Binary search (week 3 notes)
- Works only on a sorted array.
- Keep two indices, lo and hi, the ends of the part that can still hold the target.
- mid = (lo + hi) // 2. Compare a[mid] with the target.
- a[mid] == target: found. a[mid] < target: lo = mid + 1. a[mid] > target: hi = mid - 1.
- Stop when lo > hi: the target is not in the array.
- Each step halves the part that is left, so it takes about log2(n) steps.`;

interface Case {
  title: string;
  className: string;
  resources: Array<{ title: string; kind: "text"; source: null; body: string }>;
  messages: string[];
}

const CASES: Case[] = [
  {
    title: "A: a process with a shape, then a wrong idea about it",
    className: "Things I am curious about",
    resources: [],
    messages: [
      "what actually happens in memory when factorial(3) runs? I keep hearing 'call stack'",
      "so the calls finish in the same order they started, right? factorial(3) finishes first",
    ],
  },
  { title: "B: a definition", className: "Things I am curious about", resources: [], messages: ["what does idempotent mean?"] },
  {
    title: "C: a class with notes, a search step by step",
    className: "Algorithms review",
    resources: [{ title: "Week 3 notes", kind: "text", source: null, body: NOTES }],
    messages: ["can you show me binary search for 91 in [3, 8, 15, 23, 42, 57, 91]?"],
  },
  { title: "D: a question in Chinese", className: "计算机网络复习", resources: [], messages: ["路由器的最长前缀匹配是怎么选路由的？"] },
  {
    title: "E: a structure, before and after",
    className: "Things I am curious about",
    resources: [],
    messages: ["how do I insert a node in the middle of a singly linked list without losing the rest of the list?"],
  },
  {
    title: "F: three questions at once (ADR-0012)",
    className: "Things I am curious about",
    resources: [],
    messages: [
      "I would like to learn what is recursive function",
      "then what is a dynamic programming? which one is better? How do I know which one to choose?",
    ],
  },
];

interface Reply {
  asked: string;
  text: string;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}
interface Run {
  title: string;
  replies: Reply[];
}

let spent = 0;
let setAside = 0;

async function callModel(): Promise<Run[]> {
  loadEnv();
  const apiKey = process.env.OPENROUTER_KEY?.trim();
  if (!apiKey) throw new Error("No OPENROUTER_KEY in .env: nothing was called.");
  const instructions = await loadInstructions("TA");

  async function play(c: Case): Promise<Run> {
    const briefing = buildBriefing(instructions, { name: c.className, resources: c.resources });
    const history: ConversationTurn[] = [];
    const replies: Reply[] = [];
    for (const message of c.messages) {
      if (spent + setAside + ONE_CALL_AT_MOST > ALLOWED_USD) {
        console.log(`  (not asked, to stay within ${ALLOWED_USD} dollar: ${JSON.stringify(message.slice(0, 50))})`);
        break;
      }
      setAside += ONE_CALL_AT_MOST;
      let usage: CallUsage | null = null;
      const reply = openRouterReplier({
        apiKey: apiKey!,
        model: DEFAULT_MODEL,
        effort: "medium",
        maxTokens: MAX_TOKENS,
        timeoutMs: 120_000,
        onUsage: (u) => void (usage = u),
      });
      history.push({ role: "user", content: `Mina: ${message}` });
      try {
        const text = await reply(briefing, history);
        history.push({ role: "assistant", content: text });
        const u = usage as CallUsage | null;
        // If the call reported nothing, count it at the most it can cost.
        const cost = u ? callCost(u) : ONE_CALL_AT_MOST;
        spent += cost;
        replies.push({ asked: message, text, promptTokens: u?.promptTokens ?? 0, completionTokens: u?.completionTokens ?? 0, cost });
      } catch (error) {
        spent += usage ? callCost(usage) : ONE_CALL_AT_MOST;
        console.log(`  (${c.title}: the call failed: ${String(error).slice(0, 200).replace(/sk-or-\S+/g, "…")})`);
        break;
      } finally {
        setAside -= ONE_CALL_AT_MOST;
      }
    }
    return { title: c.title, replies };
  }
  return Promise.all(CASES.map(play));
}

function drawings(text: string): string[] {
  return [...text.matchAll(/(?:^|\n)[ \t]*```svg[^\n]*\n([\s\S]*?)\n[ \t]*```/g)].map((m) => m[1]!);
}

function report(runs: Run[]): void {
  const lines: string[] = ["# Drawing check, 2026-12-11", "", `Model: ${DEFAULT_MODEL}.`, ""];
  for (const run of runs) {
    console.log(`\n${run.title}`);
    lines.push(`## ${run.title}`, "");
    for (const r of run.replies) {
      const found = drawings(r.text);
      const opened = (r.text.match(/```svg/g) ?? []).length;
      const about = found.map((source) => {
        const shown = cleanDrawing(source) !== null;
        const other = [...new Set([...source.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]!))].filter(
          (c) => !/^(none|transparent|currentColor|var\(--(ink|muted|line|panel|accent|wrong|right)\))$/.test(c),
        );
        return `${source.length} chars, ${(source.match(/<[a-zA-Z]/g) ?? []).length} elements, ${shown ? "shown" : "NOT SHOWN"}${other.length ? `, other colours: ${other.join(" ")}` : ""}`;
      });
      const summary =
        `${r.text.length} chars, ${r.completionTokens} tokens out${r.completionTokens >= MAX_TOKENS - 50 ? " (AT THE LIMIT)" : ""}, ` +
        `${r.promptTokens} in, $${r.cost.toFixed(4)}; ` +
        (opened === 0 ? "no drawing" : `${found.length} drawing(s)${opened > found.length ? " + one CUT OFF" : ""}: ${about.join(" | ")}`);
      console.log(`  ${JSON.stringify(r.asked.slice(0, 44)).padEnd(48)} ${summary}`);
      lines.push(`**Mina:** ${r.asked}`, "", `**TA** (${summary}):`, "", "````text", r.text, "````", "");
    }
  }
  const total = runs.reduce((sum, run) => sum + run.replies.reduce((s, r) => s + r.cost, 0), 0);
  lines.splice(3, 0, `Total: $${total.toFixed(4)}.`);
  writeFileSync(join(OUT, "transcript.md"), lines.join("\n"));
  console.log(`\ntotal $${total.toFixed(4)}`);
}

/** The answers as the room shows them, with the page's own component and style sheet. */
function preview(runs: Run[], name = "preview"): void {
  // One page per case as well, small enough to take a picture of (case-A-light.html, ...).
  if (name === "preview") runs.forEach((run) => preview([run], `case-${run.title[0]}`));
  const css = readFileSync(join(HERE, "..", "..", "src", "client", "styles.css"), "utf8");
  const body = renderToStaticMarkup(
    <main className="chat" style={{ height: "auto" }}>
      <ol className="messages" style={{ overflow: "visible" }}>
        {runs.flatMap((run, i) => [
          <li key={`t${i}`} className="anchor">
            <p className="status">{run.title}</p>
          </li>,
          ...run.replies.flatMap((r, j) => [
            <li key={`q${i}-${j}`} className="mine">
              <span className="who">Mina</span>
              <span className="body">{r.asked}</span>
            </li>,
            <li key={`a${i}-${j}`} className={/```svg/.test(r.text) ? "agent wide" : "agent"}>
              <span className="who">TA 🤖</span>
              <TaMessage text={r.text} />
            </li>,
          ]),
        ])}
      </ol>
    </main>,
  );
  const page = (style: string, scheme: string) =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Drawing check, ${scheme}</title><style>${style}</style></head><body>${body}</body></html>`;
  writeFileSync(join(OUT, `${name}-light.html`), page(css.replace("@media (prefers-color-scheme: dark)", "@media not all"), "light"));
  writeFileSync(join(OUT, `${name}-dark.html`), page(css.replace("@media (prefers-color-scheme: dark)", "@media all"), "dark"));
  if (name === "preview") console.log(`wrote ${join(OUT, "preview-light.html")} and preview-dark.html`);
}

mkdirSync(OUT, { recursive: true });
let runs: Run[];
if (process.argv.includes("--preview")) {
  runs = JSON.parse(readFileSync(join(OUT, "replies.json"), "utf8")) as Run[];
} else {
  runs = await callModel();
  writeFileSync(join(OUT, "replies.json"), JSON.stringify(runs, null, 2));
}
report(runs);
preview(runs);
