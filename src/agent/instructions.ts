// The TA's instructions (ADR-0010, step L3): what is different about this page, then the
// vibe-learn method and its two reference parts, translated in src/agent/vibe-learn/.
//
// The page part comes first and says that it wins where the two disagree: the method was
// written for a session with file and drawing tools, and this page has neither. The method's
// files are used as they are, so a correction to the translation reaches the TA without a
// second copy to keep in step.
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const file = (path: string) => readFile(fileURLToPath(new URL(path, import.meta.url)), "utf8");

/** A skill file starts with a block of settings for the tool that loads skills; the TA does not need it. */
const withoutFrontMatter = (text: string) => text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");

/** A reference file's own title becomes a section of the one document the model reads. */
const asSection = (text: string) => `## Reference: ${text.replace(/^# /, "").trim()}`;

export async function loadInstructions(name: string): Promise<string> {
  const [page, method, drawing, retelling] = await Promise.all([
    file("./page-instructions.md"),
    file("./vibe-learn/SKILL.md"),
    file("./vibe-learn/references/drawing.md"),
    file("./vibe-learn/references/retell-and-quiz.md"),
  ]);
  return [
    page.replaceAll("{{name}}", name).trim(),
    withoutFrontMatter(method).trim(),
    asSection(drawing),
    asSection(retelling),
  ].join("\n\n");
}
