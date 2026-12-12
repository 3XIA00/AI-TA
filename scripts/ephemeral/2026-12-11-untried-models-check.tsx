// Context (ADR-0015, QST-UNTRIED-MODELS = C): the owner page lists ten models, and five of
// them never taught in the model trial (ADR-0011). 3XIA00: "C lets try first. I grant you max
// 5 dollar for this test". This asks each of the five the trial's three questions, with the
// server's exact prompt and settings of today (the TA's instructions, the class's notes,
// medium effort, 8,000 tokens to write, 120 seconds), as made-up learners:
//   1  a relation: longest-prefix match, with the class's own table
//   2  a process: binary search step by step
//   3  a retelling with a mistake, in Chinese
// Every drawing goes through the page's own cleaner (src/client/drawing.ts). The answers are
// rendered with the page's own component and style sheet, one page per model, in light and
// in dark, under scripts/ephemeral/out/2026-12-11-untried-models/ (git-ignored), next to
// transcript.md and replies.json.
//
// Before every call it sets aside the most that call can cost at its model's list price
// (10,000 tokens read, 8,000 written), and it does not make a call that could take the total
// past the allowance. So the total cannot go over 5 dollars.
//
// Used on 2026-12-11: 15 calls, 1.10 dollars counted. The three calls to Gemini 4 Carbon ran
// out of time and were counted as 0 here; if OpenRouter bills them, they add at most 0.60, so
// the true total is between 1.10 and 1.70 of the 5 dollars allowed. I read every answer and
// looked at four models' pages as pictures (Chrome on the Windows side, headless). Outcome, in
// ADR-0015:
//   - All twelve answers that came were right on the facts, and every whole drawing passed
//     the page's cleaner with only the allowed colours.
//   - Claude Opus 5.5: the best teaching of the five (shows lo and hi moving with another
//     target, ends with a question). 9 to 16 cents and 25 to 50 s a reply.
//   - GPT-6.3 Astra: clean drawings, 12 to 16 s, 9 to 11 cents; long text with headings; found
//     23 on the first step and did not show lo and hi moving.
//   - GPT-6 Luna: under 1 cent, 6 to 16 s; a label overlaps and dark text on the accent colour
//     is hard to read; same binary-search weakness.
//   - Gemini 4 Neon: about a minute a reply, 12 to 14 cents; one answer of three used all
//     8,000 tokens and lost its drawing (the page showed its note, as designed).
//   - Gemini 4 Carbon: no answer within 120 s, three times out of three. Taken off the list.
//   - It found a bug: a call that runs out of time was counted as free by the daily limit.
//     Fixed in src/agent/llm.ts with regression tests (this script counted them as 0 too, as
//     the server did then; its count was not changed afterwards, so that it shows the bug).
//
// Run:  npx tsx scripts/ephemeral/2026-12-11-untried-models-check.tsx            (calls the models)
//       npx tsx scripts/ephemeral/2026-12-11-untried-models-check.tsx --preview  (no call: renders
//                                                the saved answers again)
//       ... --only openai/gpt-6-luna    (one model; the others' saved answers are kept)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React from "react"; // this file is outside tsconfig's "include", so its JSX is the classic kind
import { renderToStaticMarkup } from "react-dom/server";
import { buildBriefing } from "../../src/agent/briefing.ts";
import { loadInstructions } from "../../src/agent/instructions.ts";
import { LlmError, openRouterReplier } from "../../src/agent/llm.ts";
import { callCost, type CallUsage } from "../../src/agent/prices.ts";
import { cleanDrawing } from "../../src/client/drawing.ts";
import { TaMessage } from "../../src/client/TaMessage.tsx";
import { loadEnv } from "../../src/server/db.ts";

(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM("").window.DOMParser;

const HERE = dirname(fileURLToPath(import.meta.url));
const OUT = join(HERE, "out", "2026-12-11-untried-models");
/** 3XIA00 allowed 5. */
const ALLOWED_USD = 5;
const MAX_TOKENS = 8000; // as in src/server/index.ts
/**
 * The five models the list had marked as never tried, with their list prices in US dollars
 * for a million tokens. Written out here because the list has changed since: it now says
 * what this check found, and Gemini 4 Carbon is no longer on it.
 */
const UNTRIED = [
  { id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5", inputPrice: 4, outputPrice: 20 },
  { id: "openai/gpt-6-luna", name: "GPT-6 Luna", inputPrice: 0.1, outputPrice: 0.5 },
  { id: "openai/gpt-6.3-astra", name: "GPT-6.3 Astra", inputPrice: 8, outputPrice: 40 },
  { id: "google/gemini-4-neon", name: "Gemini 4 Neon", inputPrice: 3, outputPrice: 15 },
  { id: "google/gemini-4-carbon", name: "Gemini 4 Carbon", inputPrice: 4, outputPrice: 20 },
];
const modelName = (id: string) => UNTRIED.find((m) => m.id === id)?.name ?? id;
/** The most one call to a model can cost: 10,000 tokens read and all 8,000 written. */
const atMost = (id: string) => {
  const m = UNTRIED.find((x) => x.id === id)!;
  return (10_000 * m.inputPrice + MAX_TOKENS * m.outputPrice) / 1e6;
};

type Material = { name: string; resources: Array<{ title: string; kind: "text"; source: null; body: string }> };

const NETWORKS: Material = {
  name: "Computer Networks, final review",
  resources: [
    {
      kind: "text",
      title: "Lecture 9 notes: IP forwarding",
      source: null,
      body: [
        "A router does not know the whole path. For each packet it looks up the destination IP address in its forwarding table and sends the packet out of one interface (next hop).",
        "Each entry is a prefix in CIDR notation, e.g. 10.1.0.0/16 means the first 16 bits are fixed.",
        "Longest-prefix match (LPM): if several entries match the destination, the router uses the one with the longest prefix length, because it is the most specific.",
        "The default route 0.0.0.0/0 matches every address and is used only when nothing longer matches.",
        "Example table used in class:",
        "  0.0.0.0/0      -> eth0 (to the ISP)",
        "  10.1.0.0/16    -> eth1",
        "  10.1.2.0/24    -> eth2",
        "  10.1.2.128/25  -> eth3",
      ].join("\n"),
    },
  ],
};

const ALGORITHMS: Material = {
  name: "Data Structures and Algorithms",
  resources: [
    {
      kind: "text",
      title: "Week 3: binary search",
      source: null,
      body: [
        "Binary search works on a sorted array. Keep two indices lo and hi (inclusive). Loop while lo <= hi:",
        "  mid = (lo + hi) // 2",
        "  if a[mid] == target: return mid",
        "  if a[mid] < target: lo = mid + 1   (the target can only be to the right)",
        "  else: hi = mid - 1                 (the target can only be to the left)",
        "If the loop ends, the target is not in the array. Each step halves the search range, so the running time is O(log n).",
      ].join("\n"),
    },
  ],
};

const CASES: Array<{ title: string; material: Material; who: string; asked: string }> = [
  {
    title: "1: a relation (longest-prefix match)",
    material: NETWORKS,
    who: "Mina",
    asked:
      "A packet for 10.1.2.200 arrives. Three entries match it, right? Why does the router pick the longest prefix and not just the first one that matches?",
  },
  {
    title: "2: a process (binary search, step by step)",
    material: ALGORITHMS,
    who: "Leo",
    asked: "can you walk me through binary search finding 23 in [3, 8, 15, 23, 42, 57, 91]? I keep getting lost with lo and hi.",
  },
  {
    title: "3: a retelling with a mistake, in Chinese",
    material: NETWORKS,
    who: "小雨",
    asked:
      "我讲一遍你看对不对：路由器收到一个 packet，就从 forwarding table 的第一行开始往下找，找到第一条能匹配目的 IP 的就用它转发。所以 default route 0.0.0.0/0 一定要放在表的最后一行，不然所有 packet 都会走它。",
  },
];

interface Reply {
  model: string;
  title: string;
  who: string;
  asked: string;
  /** The answer, or null when the call failed. */
  text: string | null;
  failure?: string;
  seconds: number;
  promptTokens: number;
  completionTokens: number;
  cost: number;
}

let spent = 0;
let setAside = 0;

async function callModels(models: string[]): Promise<Reply[]> {
  loadEnv();
  const apiKey = process.env.OPENROUTER_KEY?.trim();
  if (!apiKey) throw new Error("No OPENROUTER_KEY in .env: nothing was called.");
  const instructions = await loadInstructions("TA");

  async function ask(model: string, c: (typeof CASES)[number]): Promise<Reply | null> {
    const most = atMost(model);
    if (spent + setAside + most > ALLOWED_USD) {
      console.log(`  (not asked, to stay within ${ALLOWED_USD} dollars: ${model}, ${c.title})`);
      return null;
    }
    setAside += most;
    let usage: CallUsage | null = null;
    const reply = openRouterReplier({
      apiKey: apiKey!,
      effort: "medium",
      maxTokens: MAX_TOKENS,
      timeoutMs: 120_000,
      onUsage: (u) => void (usage = u),
    });
    const started = Date.now();
    const base = { model, title: c.title, who: c.who, asked: c.asked };
    try {
      const text = await reply(buildBriefing(instructions, c.material), [{ role: "user", content: `${c.who}: ${c.asked}` }], { model });
      const u = usage as CallUsage | null;
      // If the call reported nothing, count it at the most it can cost.
      const cost = u ? callCost(u) : most;
      spent += cost;
      return { ...base, text, seconds: (Date.now() - started) / 1000, promptTokens: u?.promptTokens ?? 0, completionTokens: u?.completionTokens ?? 0, cost };
    } catch (error) {
      const u = usage as CallUsage | null;
      // A call that answered with nothing was still paid for; one that never answered may have been.
      const cost = u ? callCost(u) : error instanceof LlmError && error.kind === "network" ? most : 0;
      spent += cost;
      const failure = String(error).slice(0, 300).replace(/sk-or-\S+/g, "…");
      return { ...base, text: null, failure, seconds: (Date.now() - started) / 1000, promptTokens: u?.promptTokens ?? 0, completionTokens: u?.completionTokens ?? 0, cost };
    } finally {
      setAside -= most;
    }
  }
  // The models side by side; each model's three questions one after another.
  const perModel = await Promise.all(
    models.map(async (model) => {
      const replies: Reply[] = [];
      for (const c of CASES) {
        const r = await ask(model, c);
        if (r) replies.push(r);
      }
      return replies;
    }),
  );
  return perModel.flat();
}

function drawings(text: string): string[] {
  return [...text.matchAll(/(?:^|\n)[ \t]*```svg[^\n]*\n([\s\S]*?)\n[ \t]*```/g)].map((m) => m[1]!);
}

function summary(r: Reply): string {
  if (r.text === null) return `FAILED after ${r.seconds.toFixed(0)} s, $${r.cost.toFixed(4)}: ${r.failure}`;
  const found = drawings(r.text);
  const opened = (r.text.match(/```svg/g) ?? []).length;
  const about = found.map((source) => {
    const shown = cleanDrawing(source) !== null;
    const other = [...new Set([...source.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]!))].filter(
      (c) => !/^(none|transparent|currentColor|var\(--(ink|muted|line|panel|accent|wrong|right)\))$/.test(c),
    );
    return `${source.length} chars, ${(source.match(/<[a-zA-Z]/g) ?? []).length} elements, ${shown ? "shown" : "NOT SHOWN"}${other.length ? `, other colours: ${other.join(" ")}` : ""}`;
  });
  return (
    `${r.seconds.toFixed(0)} s, ${r.text.length} chars, ${r.completionTokens} tokens out${r.completionTokens >= MAX_TOKENS - 50 ? " (AT THE LIMIT)" : ""}, ` +
    `${r.promptTokens} in, $${r.cost.toFixed(4)}; ` +
    (opened === 0 ? "no drawing" : `${found.length} drawing(s)${opened > found.length ? " + one CUT OFF" : ""}: ${about.join(" | ")}`)
  );
}

function report(replies: Reply[]): void {
  const total = replies.reduce((s, r) => s + r.cost, 0);
  const lines: string[] = ["# The five untried models as a TA, 2026-12-11", "", `Total: $${total.toFixed(4)}.`, ""];
  for (const m of UNTRIED) {
    const mine = replies.filter((r) => r.model === m.id);
    if (!mine.length) continue;
    console.log(`\n${m.name}  ($${mine.reduce((s, r) => s + r.cost, 0).toFixed(4)})`);
    lines.push(`## ${m.name} (\`${m.id}\`)`, "");
    for (const r of mine) {
      console.log(`  ${r.title.slice(0, 28).padEnd(30)} ${summary(r)}`);
      lines.push(`### ${r.title}`, "", `**${r.who}:** ${r.asked}`, "", `**TA** (${summary(r)}):`, "", "````text", r.text ?? "(no answer)", "````", "");
    }
  }
  writeFileSync(join(OUT, "transcript.md"), lines.join("\n"));
  console.log(`\ntotal $${total.toFixed(4)}`);
}

/** One model's answers as the room shows them, with the page's own component and style sheet. */
function preview(replies: Reply[]): void {
  const css = readFileSync(join(HERE, "..", "..", "src", "client", "styles.css"), "utf8");
  for (const m of UNTRIED) {
    const mine = replies.filter((r) => r.model === m.id && r.text !== null);
    if (!mine.length) continue;
    const body = renderToStaticMarkup(
      <main className="chat" style={{ height: "auto" }}>
        <ol className="messages" style={{ overflow: "visible" }}>
          {mine.flatMap((r, i) => [
            <li key={`t${i}`} className="anchor">
              <p className="status">{r.title}</p>
            </li>,
            <li key={`q${i}`} className="mine">
              <span className="who">{r.who}</span>
              <span className="body">{r.asked}</span>
            </li>,
            <li key={`a${i}`} className={/```svg/.test(r.text!) ? "agent wide" : "agent"}>
              <span className="who">TA 🤖 · {modelName(m.id)}</span>
              <TaMessage text={r.text!} />
            </li>,
          ])}
        </ol>
      </main>,
    );
    const page = (style: string, scheme: string) =>
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${m.name}, ${scheme}</title><style>${style}</style></head><body>${body}</body></html>`;
    const name = m.id.split("/")[1]!;
    writeFileSync(join(OUT, `${name}-light.html`), page(css.replace("@media (prefers-color-scheme: dark)", "@media not all"), "light"));
    writeFileSync(join(OUT, `${name}-dark.html`), page(css.replace("@media (prefers-color-scheme: dark)", "@media all"), "dark"));
  }
  console.log(`wrote the pages under ${OUT}`);
}

mkdirSync(OUT, { recursive: true });
const saved = join(OUT, "replies.json");
let replies: Reply[] = existsSync(saved) ? (JSON.parse(readFileSync(saved, "utf8")) as Reply[]) : [];
if (!process.argv.includes("--preview")) {
  const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;
  const models = UNTRIED.map((m) => m.id).filter((id) => !only || id === only);
  // What earlier runs spent counts against the same allowance.
  spent = replies.reduce((s, r) => s + r.cost, 0);
  const fresh = await callModels(models);
  replies = [...replies.filter((r) => !fresh.some((f) => f.model === r.model && f.title === r.title)), ...fresh];
  writeFileSync(saved, JSON.stringify(replies, null, 2));
}
report(replies);
preview(replies);
