// Model trial: which model can teach with pictures well enough to be the TA's default?
//
// Context (ADR-0010, QST-MODEL-TRIAL = A, answered by 3XIA00 on 2026-12-11: "you can use at
// most 5 for this test"). The TA so far used the smallest model with short replies. The
// vibe-learn method needs diagrams, and whether a model outside Claude's app can draw ones
// that follow the method's rules (words that fit, nothing overlapping, the page's colours)
// is the one thing the plan does not know. This script asks several models to teach the
// same three things with the translated skill and the draft page instructions next to this
// file, and saves what they wrote.
//
// What it does:
//   - reads OPENROUTER_KEY from .env through the project's own loader (the key is never printed);
//   - sends 3 cases to each model in MODELS: one call per case, models in parallel;
//   - keeps a running cost from the token counts OpenRouter returns and the list prices
//     below (read from OpenRouter's public model list on 2026-12-11), uses the cost
//     OpenRouter reports when it gives one, and refuses to start a call that could take the
//     total past BUDGET_USD;
//   - checks each drawing automatically (well-formed, forbidden parts, colours, text that
//     leaves the frame, small type, number of pages);
//   - writes results.json and index.html under scripts/ephemeral/out/2026-12-11-model-trial/
//     (ignored by git). index.html runs no script: it shows each drawing after cleaning it
//     with an allow-list, and pages through step drawings with plain CSS.
//
// Run:  npx tsx scripts/ephemeral/2026-12-11-model-trial.ts
//       npx tsx scripts/ephemeral/2026-12-11-model-trial.ts --dry   (builds the prompts, calls nothing)
//
// Used once, on 2026-12-11 (after a --dry run). Outcome, recorded in ADR-0011:
//   - All 15 calls answered. Every drawing was well-formed SVG, used only the allowed
//     elements and the page's colours; 2 lines of text out of about 270 were estimated to
//     leave the frame. So models can follow the page's drawing rules outside Claude's app.
//   - Cost: 0.35 dollars as reported by OpenRouter; 0.45 by list prices. The difference is
//     the six OpenAI calls, for which OpenRouter reported a cost of 0 (not explained).
//   - Per reply, by list prices: Haiku 5.5 0.003, GPT-6.1 Terra 0.013, GPT-6.2 Sol 0.023,
//     Sonnet 5.5 0.046, Gemini 4 Hydrogen 0.066 dollars. Haiku ran out of its 10,000 tokens
//     on the step drawing; Terra answered the first case with a table and no drawing.
//   - The "steps" case had a flaw that turned out useful: 23 is found on the first look,
//     so there is nothing to step through. All five models said so; three then chose
//     another target to show lo and hi moving.
//   - What the script cannot judge is how the pictures look. 3XIA00 chooses from index.html.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { buildBriefing, type ClassMaterial } from "../../src/agent/briefing.ts";
import { loadEnv } from "../../src/server/db.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const OUT = join(HERE, "out", "2026-12-11-model-trial");
const DRY = process.argv.includes("--dry");

/** Stop before a call that could take the estimated total past this. 3XIA00 allowed 5. */
const BUDGET_USD = 4;
const MAX_TOKENS = 10_000;

/** List prices in US dollars per million tokens, from OpenRouter's model list on 2026-12-11. */
const MODELS = [
  { id: "anthropic/claude-haiku-5.5", inPerM: 0.1, outPerM: 0.5 },
  { id: "anthropic/claude-sonnet-5.5", inPerM: 2, outPerM: 10 },
  { id: "openai/gpt-6.2-sol", inPerM: 2, outPerM: 10 },
  { id: "openai/gpt-6.1-terra", inPerM: 1, outPerM: 5 },
  { id: "google/gemini-4-hydrogen", inPerM: 1.5, outPerM: 7.5 },
] as const;
type Model = (typeof MODELS)[number];

// ---- the three cases ---------------------------------------------------------------------

interface Case {
  key: string;
  title: string;
  /** What this case is meant to show. */
  tests: string;
  material: ClassMaterial;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
}

const NETWORKS: ClassMaterial = {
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

const ALGORITHMS: ClassMaterial = {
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

const CASES: Case[] = [
  {
    key: "static",
    title: "A relation: longest-prefix match",
    tests: "One static picture with a small worked example taken from the class's own notes.",
    material: NETWORKS,
    messages: [
      {
        role: "user",
        content:
          "Mina: A packet for 10.1.2.200 arrives. Three entries match it, right? Why does the router pick the longest prefix and not just the first one that matches?",
      },
    ],
  },
  {
    key: "steps",
    title: "A process: binary search, step by step",
    tests: "A picture paged through one change at a time, in the format the page will use.",
    material: ALGORITHMS,
    messages: [
      {
        role: "user",
        content: "Leo: can you walk me through binary search finding 23 in [3, 8, 15, 23, 42, 57, 91]? I keep getting lost with lo and hi.",
      },
    ],
  },
  {
    key: "retell-zh",
    title: "A retelling with a mistake, in Chinese",
    tests: "Answering in the learner's language with the course's English terms; the learner's model and the corrected one, with Chinese text that has to fit in boxes.",
    material: NETWORKS,
    messages: [
      {
        role: "user",
        content:
          "小雨: 我讲一遍你看对不对：路由器收到一个 packet，就从 forwarding table 的第一行开始往下找，找到第一条能匹配目的 IP 的就用它转发。所以 default route 0.0.0.0/0 一定要放在表的最后一行，不然所有 packet 都会走它。",
      },
    ],
  },
];

// ---- the prompt --------------------------------------------------------------------------

const read = (...path: string[]) => readFileSync(join(...path), "utf8");
const skill = join(ROOT, "src", "agent", "vibe-learn");
const withoutFrontMatter = (text: string) => text.replace(/^---\n[\s\S]*?\n---\n/, "");

const INSTRUCTIONS = [
  read(HERE, "2026-12-11-model-trial-page-instructions.md").replaceAll("{{name}}", "TA").trim(),
  withoutFrontMatter(read(skill, "SKILL.md")).trim(),
  "## Reference: " + read(skill, "references", "drawing.md").replace(/^# /, "").trim(),
  "## Reference: " + read(skill, "references", "retell-and-quiz.md").replace(/^# /, "").trim(),
].join("\n\n");

// ---- checking a drawing ------------------------------------------------------------------

const ALLOWED_ELEMENTS = new Set([
  "svg", "g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text", "tspan", "defs", "marker", "title",
]);
const ALLOWED_COLOURS = new Set([
  "var(--ink)", "var(--muted)", "var(--line)", "var(--panel)", "var(--accent)", "var(--wrong)", "var(--right)",
  "none", "currentcolor", "context-stroke", "context-fill",
]);

interface DrawingReport {
  steps: boolean;
  wellFormed: boolean;
  /** Forbidden elements and attributes found (and removed before showing). */
  forbidden: string[];
  otherColours: string[];
  /** Lines of text estimated to leave the viewBox. */
  overflowing: string[];
  smallType: number;
  pages: number;
  textLines: number;
  /** The drawing after cleaning, or null when it is not well-formed SVG. */
  clean: string | null;
}

function checkDrawing(source: string, steps: boolean): DrawingReport {
  const report: DrawingReport = {
    steps, wellFormed: false, forbidden: [], otherColours: [], overflowing: [], smallType: 0, pages: 0, textLines: 0, clean: null,
  };
  let dom: JSDOM;
  try {
    dom = new JSDOM(source, { contentType: "image/svg+xml" });
  } catch {
    return report;
  }
  const svg = dom.window.document.documentElement;
  if (svg.localName !== "svg") return report;
  report.wellFormed = true;

  // Clean with an allow-list, noting what was removed.
  for (const el of Array.from(svg.querySelectorAll("*"))) {
    if (!ALLOWED_ELEMENTS.has(el.localName)) {
      report.forbidden.push(`<${el.localName}>`);
      el.remove();
      continue;
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim();
      const leaves = /url\(\s*['"]?(?!#)/i.test(value) || /^\s*(https?:|javascript:|data:)/i.test(value);
      if (name.startsWith("on") || name === "href" || name === "xlink:href" || name === "style" || leaves) {
        report.forbidden.push(`${name} on <${el.localName}>`);
        el.removeAttribute(attr.name);
      }
    }
  }
  svg.removeAttribute("width");
  svg.removeAttribute("height");

  const viewBox = (svg.getAttribute("viewBox") ?? "").split(/[\s,]+/).map(Number);
  const width = viewBox.length === 4 && Number.isFinite(viewBox[2]) ? viewBox[2]! : NaN;
  if (!Number.isFinite(width)) report.forbidden.push("no usable viewBox");

  const inherited = (el: Element, name: string): string | null => {
    for (let e: Element | null = el; e; e = e.parentElement) {
      const v = e.getAttribute(name);
      if (v !== null) return v;
    }
    return null;
  };
  /** Sum of translate() x offsets on the element and its ancestors; NaN if another transform is used. */
  const offsetX = (el: Element): number => {
    let x = 0;
    for (let e: Element | null = el; e; e = e.parentElement) {
      const t = e.getAttribute("transform");
      if (!t) continue;
      const m = /^\s*translate\(\s*(-?[\d.]+)(?:[\s,]+-?[\d.]+)?\s*\)\s*$/.exec(t);
      if (!m) return NaN;
      x += Number(m[1]);
    }
    return x;
  };
  const widthOf = (text: string, size: number) =>
    Array.from(text).reduce((w, ch) => w + (ch === " " ? 0.3 : (ch.codePointAt(0) ?? 0) >= 0x2e80 ? 1 : 0.55), 0) * size;

  for (const el of Array.from(svg.querySelectorAll("*"))) {
    for (const name of ["fill", "stroke", "stop-color", "color"]) {
      const v = el.getAttribute(name);
      if (v !== null && !ALLOWED_COLOURS.has(v.trim().toLowerCase()) && !/^url\(#/.test(v.trim())) report.otherColours.push(v.trim());
    }
    const step = Number(el.getAttribute("data-step") ?? el.getAttribute("data-only"));
    if (Number.isFinite(step)) report.pages = Math.max(report.pages, step);
  }

  // One "line" is a <text> with no positioned <tspan>, or each <tspan> that has its own x.
  const lines: Array<{ el: Element; text: string }> = [];
  for (const text of Array.from(svg.querySelectorAll("text"))) {
    const positioned = Array.from(text.querySelectorAll("tspan")).filter((t) => t.hasAttribute("x"));
    if (positioned.length === 0) lines.push({ el: text, text: text.textContent ?? "" });
    else for (const t of positioned) lines.push({ el: t, text: t.textContent ?? "" });
  }
  for (const { el, text } of lines) {
    const content = text.replace(/\s+/g, " ").trim();
    if (!content) continue;
    report.textLines++;
    const size = Number.parseFloat(inherited(el, "font-size") ?? "16");
    if (size < 13) report.smallType++;
    const x = Number.parseFloat(inherited(el, "x") ?? "0") + offsetX(el);
    if (!Number.isFinite(x) || !Number.isFinite(width)) continue;
    const w = widthOf(content, size);
    const anchor = inherited(el, "text-anchor") ?? "start";
    const [left, right] = anchor === "middle" ? [x - w / 2, x + w / 2] : anchor === "end" ? [x - w, x] : [x, x + w];
    if (left < -2 || right > width + 2) report.overflowing.push(content.length > 50 ? `${content.slice(0, 50)}…` : content);
  }
  report.clean = svg.outerHTML;
  return report;
}

// ---- calling a model ---------------------------------------------------------------------

interface Outcome {
  model: string;
  case: string;
  ok: boolean;
  error?: string;
  seconds: number;
  promptTokens: number;
  completionTokens: number;
  /** What OpenRouter said the call cost, when it said. */
  reportedCost: number | null;
  /** Token counts times list prices. */
  estimatedCost: number;
  finishReason: string | null;
  reply: string;
  drawings: DrawingReport[];
}

let spent = 0;
const cost = (o: Pick<Outcome, "reportedCost" | "estimatedCost">) => o.reportedCost ?? o.estimatedCost;

async function ask(model: Model, c: Case, apiKey: string): Promise<Outcome> {
  const system = buildBriefing(INSTRUCTIONS, c.material);
  const outcome: Outcome = {
    model: model.id, case: c.key, ok: false, seconds: 0, promptTokens: 0, completionTokens: 0,
    reportedCost: null, estimatedCost: 0, finishReason: null, reply: "", drawings: [],
  };
  // About 4 characters a token for English; a call can cost at most this.
  const worst = ((system.length / 3) * model.inPerM + MAX_TOKENS * model.outPerM) / 1e6;
  if (spent + worst > BUDGET_USD) {
    outcome.error = `skipped: could take the total past ${BUDGET_USD} dollars`;
    return outcome;
  }
  spent += worst; // reserved; replaced by the real figure below
  const started = Date.now();
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "AI-TA" },
      body: JSON.stringify({
        model: model.id,
        messages: [{ role: "system", content: system }, ...c.messages],
        max_tokens: MAX_TOKENS,
        reasoning_effort: "medium",
      }),
      signal: AbortSignal.timeout(240_000),
    });
    const text = await res.text();
    let data: {
      choices?: Array<{ message?: { content?: string | null }; finish_reason?: string | null }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
      error?: { message?: string };
    } = {};
    try {
      data = JSON.parse(text);
    } catch {
      outcome.error = `HTTP ${res.status}, not JSON`;
    }
    if (!res.ok || data.error) outcome.error = `HTTP ${res.status}: ${data.error?.message ?? "no detail"}`.slice(0, 300);
    outcome.promptTokens = data.usage?.prompt_tokens ?? 0;
    outcome.completionTokens = data.usage?.completion_tokens ?? 0;
    outcome.reportedCost = typeof data.usage?.cost === "number" ? data.usage.cost : null;
    outcome.finishReason = data.choices?.[0]?.finish_reason ?? null;
    outcome.reply = data.choices?.[0]?.message?.content?.trim() ?? "";
    if (!outcome.error && !outcome.reply) outcome.error = "the model returned no text";
    outcome.ok = !outcome.error;
  } catch (err) {
    outcome.error = `request failed: ${(err as Error).message}`.slice(0, 300);
  }
  outcome.seconds = Math.round((Date.now() - started) / 100) / 10;
  outcome.estimatedCost = (outcome.promptTokens * model.inPerM + outcome.completionTokens * model.outPerM) / 1e6;
  spent += cost(outcome) - worst;
  for (const m of outcome.reply.matchAll(/```svg( steps)?[^\n]*\n([\s\S]*?)```/g)) {
    outcome.drawings.push(checkDrawing(m[2]!.trim(), Boolean(m[1])));
  }
  return outcome;
}

// ---- the page of results -----------------------------------------------------------------

const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const usd = (n: number) => `$${n.toFixed(4)}`;

function stepCss(): string {
  const rules: string[] = [];
  for (let k = 1; k <= 9; k++) {
    const at = `.steps input:nth-of-type(${k}):checked ~ .fig`;
    rules.push(`${at} [data-only]:not([data-only="${k}"]) { display: none; }`);
    for (let j = 1; j <= 9; j++) {
      if (j > k) rules.push(`${at} [data-step="${j}"] { display: none; }`);
      if (j < k) rules.push(`${at} .say[data-step="${j}"], ${at} [data-step="${j}"] .say { opacity: 0.4; }`);
    }
  }
  return rules.join("\n");
}

function renderReply(o: Outcome, id: string): string {
  let n = 0;
  const parts = o.reply.split(/```svg(?: steps)?[^\n]*\n[\s\S]*?```/g);
  let html = "";
  parts.forEach((part, i) => {
    if (part.trim()) html += `<pre class="text">${esc(part.trim())}</pre>`;
    if (i < parts.length - 1) {
      const d = o.drawings[n++];
      if (!d?.clean) {
        html += `<p class="bad">This drawing is not well-formed SVG and cannot be shown.</p>`;
      } else if (d.steps && d.pages > 1) {
        const pages = Math.min(d.pages, 9);
        const radios = Array.from({ length: pages }, (_, p) =>
          `<input type="radio" name="${id}-${n}" id="${id}-${n}-${p + 1}"${p === 0 ? " checked" : ""}><label for="${id}-${n}-${p + 1}">${p + 1}</label>`,
        ).join("");
        html += `<div class="steps"><span class="hint">page:</span>${radios}<div class="fig">${d.clean}</div></div>`;
      } else {
        html += `<div class="fig">${d.clean}</div>`;
      }
    }
  });
  return html;
}

function facts(o: Outcome): string {
  const list = [`${o.seconds}s`, `${o.promptTokens} in, ${o.completionTokens} out`, `${usd(cost(o))}${o.reportedCost === null ? " (estimated)" : ""}`];
  if (o.finishReason && o.finishReason !== "stop") list.push(`ended: ${o.finishReason}`);
  o.drawings.forEach((d, i) => {
    const issues = [
      !d.wellFormed && "not well-formed",
      d.forbidden.length > 0 && `${d.forbidden.length} forbidden part(s) removed: ${[...new Set(d.forbidden)].slice(0, 4).join(", ")}`,
      d.otherColours.length > 0 && `${d.otherColours.length} colour(s) outside the page's set (${[...new Set(d.otherColours)].slice(0, 3).join(", ")})`,
      d.overflowing.length > 0 && `${d.overflowing.length} of ${d.textLines} line(s) of text may leave the frame`,
      d.smallType > 0 && `${d.smallType} line(s) of type under 13`,
    ].filter(Boolean);
    list.push(`drawing ${i + 1}${d.steps ? ` (${d.pages} pages)` : ""}: ${issues.length ? issues.join("; ") : "no automatic finding"}`);
  });
  if (o.drawings.length === 0) list.push("no drawing");
  return list.map(esc).join(" · ");
}

function page(outcomes: Outcome[]): string {
  const total = outcomes.reduce((s, o) => s + cost(o), 0);
  const sections = CASES.map((c, ci) => {
    const cards = MODELS.map((m, mi) => {
      const o = outcomes.find((x) => x.model === m.id && x.case === c.key);
      if (!o) return "";
      const body = o.ok ? renderReply(o, `c${ci}m${mi}`) : `<p class="bad">${esc(o.error ?? "failed")}</p>`;
      return `<article><h3>${esc(m.id)}</h3><p class="facts">${facts(o)}</p>${body}</article>`;
    }).join("\n");
    const asked = c.messages.map((m) => esc(m.content)).join("<br>");
    return `<section><h2>${ci + 1}. ${esc(c.title)}</h2><p class="facts">${esc(c.tests)}</p><blockquote>${asked}</blockquote>${cards}</section>`;
  }).join("\n");
  const rows = MODELS.map((m) => {
    const mine = outcomes.filter((o) => o.model === m.id);
    const sum = mine.reduce((s, o) => s + cost(o), 0);
    const done = mine.filter((o) => o.ok).length;
    return `<tr><td>${esc(m.id)}</td><td>${done} of ${mine.length}</td><td>${usd(sum / Math.max(done, 1))}</td><td>$${m.inPerM} / $${m.outPerM}</td></tr>`;
  }).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI-TA model trial, 2026-12-11</title>
<style>
:root { --bg: #f6f5f1; --ink: #1d1d1b; --muted: #6b6a65; --line: #b9b7ae; --panel: #ffffff; --accent: #c2410c; --wrong: #b91c1c; --right: #15803d; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #171716; --ink: #ecebe6; --muted: #a3a29b; --line: #5c5b55; --panel: #242422; --accent: #fb923c; --wrong: #f87171; --right: #4ade80; }
}
body { margin: 0 auto; max-width: 860px; padding: 24px 16px 80px; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, sans-serif; }
h1 { font-size: 24px; } h2 { margin-top: 48px; font-size: 20px; } h3 { margin: 0; font-size: 16px; font-family: ui-monospace, monospace; }
table { border-collapse: collapse; } td, th { padding: 4px 14px 4px 0; text-align: left; border-bottom: 1px solid var(--line); }
blockquote { margin: 8px 0 16px; padding: 8px 12px; border-left: 3px solid var(--line); }
article { margin: 16px 0; padding: 14px 16px; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
.facts { margin: 4px 0 10px; color: var(--muted); font-size: 13px; }
.text { margin: 8px 0; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
.fig { margin: 10px 0; } .fig svg { display: block; width: 100%; max-width: 720px; height: auto; }
.bad { color: var(--wrong); }
.steps .hint { color: var(--muted); font-size: 13px; margin-right: 6px; }
.steps input { position: absolute; opacity: 0; }
.steps label { display: inline-block; min-width: 28px; margin-right: 4px; padding: 2px 0; text-align: center; border: 1px solid var(--line); border-radius: 6px; cursor: pointer; }
.steps input:checked + label { background: var(--accent); border-color: var(--accent); color: var(--panel); }
.steps input:focus-visible + label { outline: 2px solid var(--ink); }
${stepCss()}
</style></head><body>
<h1>AI-TA model trial</h1>
<p>Five models were given the translated <code>vibe-learn</code> method, the draft instructions for this page, and a small class. Each was asked the same three things once. Total cost: <strong>${usd(total)}</strong>.</p>
<p class="facts">Text is shown as the model wrote it (Markdown is not rendered here). Each drawing is shown after removing anything outside the allowed set; the line under each model's name says what was removed and what an automatic check found. "May leave the frame" is an estimate from character counts, so look at the picture.</p>
<table><tr><th>Model</th><th>Answered</th><th>Cost per reply</th><th>List price in / out, per million tokens</th></tr>${rows}</table>
${sections}
</body></html>`;
}

// ---- run ---------------------------------------------------------------------------------

async function main() {
  loadEnv();
  const apiKey = process.env.OPENROUTER_KEY?.trim();
  console.log(`instructions: ${INSTRUCTIONS.length} characters; ${MODELS.length} models x ${CASES.length} cases`);
  if (DRY) {
    mkdirSync(OUT, { recursive: true });
    writeFileSync(join(OUT, "prompt-example.txt"), buildBriefing(INSTRUCTIONS, CASES[0]!.material));
    console.log("dry run: wrote prompt-example.txt, called nothing");
    return;
  }
  if (!apiKey) {
    console.error("No OPENROUTER_KEY in .env: nothing was called.");
    process.exitCode = 1;
    return;
  }
  const outcomes: Outcome[] = [];
  await Promise.all(
    MODELS.map(async (model) => {
      for (const c of CASES) {
        const o = await ask(model, c, apiKey);
        outcomes.push(o);
        const drew = o.drawings.map((d) => (d.wellFormed ? (d.steps ? `steps:${d.pages}` : "static") : "broken")).join(",") || "none";
        console.log(
          `${o.ok ? "ok  " : "FAIL"} ${model.id.padEnd(30)} ${c.key.padEnd(10)} ${String(o.seconds).padStart(6)}s ` +
            `${String(o.promptTokens).padStart(6)} in ${String(o.completionTokens).padStart(6)} out ${usd(cost(o))} drawings: ${drew}` +
            (o.error ? `  (${o.error})` : ""),
        );
      }
    }),
  );
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "results.json"), JSON.stringify(outcomes, null, 2));
  writeFileSync(join(OUT, "index.html"), page(outcomes));
  const total = outcomes.reduce((s, o) => s + cost(o), 0);
  const reported = outcomes.filter((o) => o.reportedCost !== null).length;
  console.log(`total ${usd(total)} (${reported} of ${outcomes.length} calls with a cost reported by OpenRouter; the rest estimated from list prices)`);
  console.log(`wrote ${join(OUT, "index.html")}`);
}

await main();
