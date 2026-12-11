// One message of the TA as the page shows it (ADR-0013): Markdown for the text, and a cleaned
// drawing wherever the TA wrote one between a line of ```svg and a line of ```.
//
// Only the TA's messages come through here. What a person types is shown exactly as typed.
import { createElement, type ReactNode } from "react";
import Markdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import { cleanDrawing, drawingTitle, type DrawingNode } from "./drawing.ts";

type Part = { kind: "text"; text: string } | { kind: "drawing"; source: string } | { kind: "cut" };

const DRAWING_BLOCK = /(?:^|\n)[ \t]*```svg[^\n]*\n([\s\S]*?)\n[ \t]*```[ \t]*(?=\n|$)/;
const DRAWING_OPENED = /(?:^|\n)[ \t]*```svg[^\n]*(?:\n[\s\S]*)?$/;

export function hasDrawing(text: string): boolean {
  return DRAWING_BLOCK.test(text);
}

/** The message as text and drawings, in the order they were written. */
function parts(text: string): Part[] {
  const out: Part[] = [];
  // split() with one capture group: text, drawing, text, drawing, ..., text.
  text.split(new RegExp(DRAWING_BLOCK, "g")).forEach((piece, i, all) => {
    if (i % 2 === 1) return void out.push({ kind: "drawing", source: piece });
    // A drawing that was opened and never closed: the answer stopped in the middle of it.
    const opened = i === all.length - 1 ? DRAWING_OPENED.exec(piece) : null;
    const prose = opened ? piece.slice(0, opened.index) : piece;
    if (prose.trim()) out.push({ kind: "text", text: prose });
    if (opened) out.push({ kind: "cut" });
  });
  return out;
}

function element(node: DrawingNode, key: number): ReactNode {
  return createElement(
    node.tag,
    { ...node.attrs, key },
    ...node.children.map((child, i) => (typeof child === "string" ? child : element(child, i))),
  );
}

function Drawing({ source }: { source: string }) {
  const svg = cleanDrawing(source);
  if (!svg) return <p className="drawing-note">(A drawing was here, but the page could not show it. Ask for it again.)</p>;
  const title = drawingTitle(svg);
  return (
    <figure className="drawing">
      {createElement(
        "svg",
        { ...svg.attrs, xmlns: "http://www.w3.org/2000/svg", role: "img", "aria-label": title ?? "A drawing by the TA" },
        ...svg.children.map((child, i) => (typeof child === "string" ? null : element(child, i))),
      )}
    </figure>
  );
}

// Markdown turns *a star pair* into italics. In a lesson a star is nearly always a
// multiplication sign ("3*2*1", "n*fact(n-1)*2"), and italics would swallow the stars and
// change what the line says. So a single-star pair is shown as typed. Bold (two stars) and
// _underscore italics_ are left alone.
interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
  position?: { start: { offset?: number } };
}
function starsAsTyped() {
  return (tree: MdNode, file: unknown) => {
    const source = String(file);
    const walk = (node: MdNode) => {
      if (!node.children) return;
      node.children = node.children.flatMap((child) => {
        walk(child);
        const at = child.position?.start.offset;
        return child.type === "emphasis" && at !== undefined && source[at] === "*"
          ? [{ type: "text", value: "*" }, ...(child.children ?? []), { type: "text", value: "*" }]
          : [child];
      });
    };
    walk(tree);
  };
}

const COMPONENTS: Components = {
  // An image is never loaded: the address would be fetched from the learner's browser, and a
  // line planted in a class's materials could use that to send what was said here to
  // someone else. Its description is shown instead.
  img: ({ alt }) => <>{alt ? `(image: ${alt})` : "(image)"}</>,
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow">
      {children}
    </a>
  ),
  // A chat message is not a document: headings stay the size of a strong line.
  h1: ({ children }) => <p className="heading">{children}</p>,
  h2: ({ children }) => <p className="heading">{children}</p>,
  h3: ({ children }) => <p className="heading">{children}</p>,
  h4: ({ children }) => <p className="heading">{children}</p>,
  h5: ({ children }) => <p className="heading">{children}</p>,
  h6: ({ children }) => <p className="heading">{children}</p>,
  table: ({ children }) => (
    <div className="table-scroll">
      <table>{children}</table>
    </div>
  ),
};

export function TaMessage({ text }: { text: string }) {
  return (
    <div className="body ta">
      {parts(text).map((part, i) =>
        part.kind === "drawing" ? (
          <Drawing key={i} source={part.source} />
        ) : part.kind === "cut" ? (
          <p key={i} className="drawing-note">
            (The answer stopped in the middle of a drawing, so the drawing is not shown. Ask for it again.)
          </p>
        ) : (
          <Markdown key={i} remarkPlugins={[remarkGfm, remarkBreaks, starsAsTyped]} components={COMPONENTS}>
            {part.text}
          </Markdown>
        ),
      )}
    </div>
  );
}
