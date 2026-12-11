// Context (ADR-0013, step L4): prints what the page's cleaner makes of an SVG drawing, so the
// result can be read by eye and not only asserted on in tests. With no argument it cleans a
// hostile sample; with a path it cleans every ```svg block of that file (for example a
// transcript of a live check) and says for each whether it would be shown and what was lost.
//
// Used on 2026-12-11 on the hostile sample (only rect, line and text were left, with the
// page's colours) and on the model trial's replies: 16 of 17 drawings were shown with every
// element they were written with; the 17th is the one cut off at the token limit, refused as
// it should be. Recorded in ADR-0013.
//
// Run:  npx tsx scripts/ephemeral/2026-12-11-show-cleaned-drawing.ts [file.md]
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { cleanDrawing, type DrawingNode } from "../../src/client/drawing.ts";

(globalThis as { DOMParser?: unknown }).DOMParser = new JSDOM("").window.DOMParser;

const SAMPLE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" onload="alert(1)">
  <script>alert(1)</script>
  <a href="javascript:alert(1)"><text x="10" y="20">click me</text></a>
  <rect x="10" y="30" width="80" height="40" onclick="alert(2)" fill="#fff" stroke="black" class="x"/>
  <line x1="0" y1="0" x2="50" y2="50" stroke="var(--ink)" marker-end="url(https://evil.example/m.svg#m)"/>
  <text x="10" y="90" fill="var(--ink)" font-size="14">kept <tspan font-weight="bold">this</tspan></text>
</svg>`;

function print(node: DrawingNode, depth = 0): string {
  const attrs = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${v}"`).join("");
  const inside = node.children.map((c) => (typeof c === "string" ? c : `\n${print(c, depth + 1)}`)).join("");
  return `${"  ".repeat(depth)}<${node.tag}${attrs}>${inside}`;
}

function count(node: DrawingNode): number {
  return 1 + node.children.reduce((n, c) => n + (typeof c === "string" ? 0 : count(c)), 0);
}

const path = process.argv[2];
if (!path) {
  const cleaned = cleanDrawing(SAMPLE);
  console.log(cleaned ? print(cleaned) : "not shown");
} else {
  const blocks = [...readFileSync(path, "utf8").matchAll(/(?:^|\n)[ \t]*```svg[^\n]*\n([\s\S]*?)\n[ \t]*```/g)].map((m) => m[1]!);
  console.log(`${blocks.length} drawing(s) in ${path}`);
  blocks.forEach((source, i) => {
    const cleaned = cleanDrawing(source);
    const written = (source.match(/<[a-zA-Z]/g) ?? []).length;
    const colours = [...new Set([...source.matchAll(/(?:fill|stroke)="([^"]*)"/g)].map((m) => m[1]!))].filter(
      (c) => !/^(none|transparent|currentColor|var\(--(ink|muted|line|panel|accent|wrong|right)\))$/.test(c),
    );
    console.log(
      `  ${i + 1}: ${source.length} characters, ${written} elements written, ` +
        (cleaned ? `shown with ${count(cleaned)} elements` : "NOT SHOWN") +
        (colours.length ? `, colours replaced: ${colours.join(" ")}` : ""),
    );
  });
}
