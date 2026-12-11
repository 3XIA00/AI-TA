// A drawing the TA wrote, made safe to show (ADR-0010 step L4, ADR-0013).
//
// The TA's drawing is text written by a model that has read the class's materials, and anyone
// can put anything in a class's materials. So the drawing is treated as untrusted: it is never
// handed to the browser as markup. It is parsed, and a new tree is built from it that holds
// only the element names, attribute names and values listed in this file. What is not listed
// does not exist in the result: no script, no event handler, no link, no image, no embedded
// HTML, no style sheet, no address outside the drawing. The page then creates its elements
// from that tree (TaMessage.tsx).
//
// An allow-list and not a block-list on purpose: a block-list is safe only against the
// attacks its author thought of.

/** One element of a cleaned drawing. `attrs` are named as React names them. */
export interface DrawingNode {
  tag: string;
  attrs: Record<string, string>;
  children: (DrawingNode | string)[];
}

/** A drawing larger than this is not shown: a note takes its place. */
export const MAX_DRAWING_CHARS = 40_000;
export const MAX_DRAWING_ELEMENTS = 800;

const SHAPES = new Set(["rect", "circle", "ellipse", "line", "polyline", "polygon", "path"]);
const CONTAINERS = new Set(["svg", "g", "defs", "marker"]);
const TEXT_HOLDERS = new Set(["text", "tspan", "title", "desc"]);
const ELEMENTS = new Set([...SHAPES, ...CONTAINERS, ...TEXT_HOLDERS]);

// Attribute as written in SVG -> the name React sets it by.
const NUMBERS: Record<string, string> = {
  x: "x", y: "y", x1: "x1", y1: "y1", x2: "x2", y2: "y2", cx: "cx", cy: "cy", r: "r", rx: "rx", ry: "ry",
  dx: "dx", dy: "dy", width: "width", height: "height",
  "stroke-width": "strokeWidth", "stroke-dasharray": "strokeDasharray", "stroke-dashoffset": "strokeDashoffset",
  "stroke-opacity": "strokeOpacity", "fill-opacity": "fillOpacity", opacity: "opacity",
  "font-size": "fontSize", "letter-spacing": "letterSpacing",
  markerWidth: "markerWidth", markerHeight: "markerHeight", refX: "refX", refY: "refY",
};
const WORDS: Record<string, [string, RegExp]> = {
  "stroke-linecap": ["strokeLinecap", /^(butt|round|square)$/],
  "stroke-linejoin": ["strokeLinejoin", /^(miter|round|bevel)$/],
  "fill-rule": ["fillRule", /^(nonzero|evenodd)$/],
  "font-weight": ["fontWeight", /^(normal|bold|bolder|lighter|[1-9]00)$/],
  "font-style": ["fontStyle", /^(normal|italic|oblique)$/],
  "font-family": ["fontFamily", /^[A-Za-z0-9 ,'"-]{1,80}$/],
  "text-anchor": ["textAnchor", /^(start|middle|end)$/],
  "dominant-baseline": ["dominantBaseline", /^[a-z-]{1,24}$/],
  "alignment-baseline": ["alignmentBaseline", /^[a-z-]{1,24}$/],
  orient: ["orient", /^(auto|auto-start-reverse|-?[0-9.]+(deg)?)$/],
  markerUnits: ["markerUnits", /^(strokeWidth|userSpaceOnUse)$/],
  preserveAspectRatio: ["preserveAspectRatio", /^[A-Za-z ]{1,40}$/],
  // Geometry: digits, signs, separators and the letters of path commands and transforms.
  d: ["d", /^[0-9MmLlHhVvCcSsQqTtAaZzEe .,+-]{1,8000}$/],
  points: ["points", /^[0-9Ee .,+-]{1,8000}$/],
  transform: ["transform", /^(?:\s*(?:translate|rotate|scale|skewX|skewY|matrix)\s*\([0-9Ee .,+-]*\)\s*,?)+$/],
  viewBox: ["viewBox", /^\s*-?[0-9.]+[ ,]+-?[0-9.]+[ ,]+[0-9.]+[ ,]+[0-9.]+\s*$/],
};
const NUMBER = /^-?[0-9.]+(?:e-?[0-9]+)?(?:px|em|%)?(?:[ ,]+-?[0-9.]+(?:e-?[0-9]+)?(?:px|em|%)?)*$/i;

// Colours: only the names the page gives values to, in light and in dark (styles.css), so a
// drawing cannot be dark ink on a dark page.
const COLOUR = /^(none|transparent|currentColor|var\(--(ink|muted|line|panel|accent|wrong|right)\))$/;
const MARKERS: Record<string, string> = { "marker-start": "markerStart", "marker-mid": "markerMid", "marker-end": "markerEnd" };
const ID = /^[A-Za-z][A-Za-z0-9_-]{0,40}$/;
const LOCAL_URL = /^url\(\s*['"]?#([A-Za-z][A-Za-z0-9_-]{0,40})['"]?\s*\)$/;

/**
 * A colour the page does not know (a hex code, "black") becomes the page colour with the same
 * job: ink for lines and text, the panel colour for the inside of a shape. The drawing keeps
 * its meaning and stays readable in dark.
 */
function colour(name: "fill" | "stroke", value: string, tag: string): string {
  if (COLOUR.test(value)) return value;
  if (name === "stroke" || TEXT_HOLDERS.has(tag)) return "var(--ink)";
  return SHAPES.has(tag) && tag !== "line" && tag !== "polyline" ? "var(--panel)" : "var(--ink)";
}

function cleanAttrs(el: Element, tag: string, idPrefix: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const { name, value: raw } of Array.from(el.attributes)) {
    const value = raw.trim();
    if (name === "fill" || name === "stroke") attrs[name] = colour(name, value, tag);
    else if (name in NUMBERS) {
      if (NUMBER.test(value)) attrs[NUMBERS[name]!] = value;
    } else if (name in WORDS) {
      const [prop, pattern] = WORDS[name]!;
      if (pattern.test(value)) attrs[prop] = value;
    } else if (name in MARKERS) {
      // An arrowhead may point only at a marker inside this same drawing.
      const target = LOCAL_URL.exec(value)?.[1];
      if (target) attrs[MARKERS[name]!] = `url(#${idPrefix}${target})`;
    } else if (name === "id") {
      // Renamed per drawing: two drawings on one page may both call their arrowhead "arrow".
      if (ID.test(value)) attrs.id = `${idPrefix}${value}`;
    }
    // Everything else is dropped: on..., href, style, class, xmlns:..., data-..., and the rest.
  }
  return attrs;
}

function clean(el: Element, idPrefix: string, budget: { left: number }): DrawingNode | null {
  const tag = el.localName;
  if (!ELEMENTS.has(tag) || --budget.left < 0) return null;
  const node: DrawingNode = { tag, attrs: cleanAttrs(el, tag, idPrefix), children: [] };
  if (SHAPES.has(tag)) return node; // a shape has nothing inside it that is drawn
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 1) {
      const kept = clean(child as Element, idPrefix, budget);
      // Text may hold only a tspan; a container may hold anything on the list.
      if (kept && (!TEXT_HOLDERS.has(tag) || kept.tag === "tspan")) node.children.push(kept);
    } else if ((child.nodeType === 3 || child.nodeType === 4) && TEXT_HOLDERS.has(tag)) {
      if (child.nodeValue) node.children.push(child.nodeValue);
    }
  }
  return node;
}

function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * The drawing as a tree that is safe to show, or null when it cannot be shown: it is not
 * well-formed, not an SVG, has no size, is too large, or nothing in it is drawn. The caller
 * shows a note in its place, so a broken drawing never breaks the page.
 */
export function cleanDrawing(source: string): DrawingNode | null {
  if (source.length > MAX_DRAWING_CHARS) return null;
  let root: Element | null;
  try {
    const doc = new DOMParser().parseFromString(source.trim(), "image/svg+xml");
    root = doc.documentElement;
    if (!root || root.localName !== "svg" || doc.getElementsByTagName("parsererror").length > 0) return null;
  } catch {
    return null;
  }
  const budget = { left: MAX_DRAWING_ELEMENTS };
  const svg = clean(root, `d${hash(source)}-`, budget);
  if (!svg || budget.left < 0) return null;

  // The page fits the drawing to the conversation, so the drawing's own size goes and its
  // viewBox stays. A drawing that gave only a width and a height gets its viewBox from them.
  const { width, height, viewBox, ...rest } = svg.attrs;
  const box = viewBox ?? (width && height && /^[0-9.]+(px)?$/.test(width) && /^[0-9.]+(px)?$/.test(height)
    ? `0 0 ${parseFloat(width)} ${parseFloat(height)}`
    : null);
  if (!box) return null;
  const drawsSomething = (n: DrawingNode): boolean =>
    SHAPES.has(n.tag) || n.tag === "text" || n.children.some((c) => typeof c !== "string" && c.tag !== "defs" && drawsSomething(c));
  if (!drawsSomething(svg)) return null;

  svg.attrs = { ...rest, viewBox: box };
  return svg;
}

/** The drawing's own name for itself (`<title>`), read out to someone who cannot see it. */
export function drawingTitle(svg: DrawingNode): string | null {
  const title = svg.children.find((c): c is DrawingNode => typeof c !== "string" && c.tag === "title");
  const text = title?.children.filter((c) => typeof c === "string").join("").trim();
  return text ? text.slice(0, 200) : null;
}
