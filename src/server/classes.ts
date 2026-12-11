// Turning what the "create a class" form sent into a class that may be stored
// (ADR-0010, step L2). Everything here refuses before anything is stored.
//
// Checks, cheapest first:
//   1. the class has a name;
//   2. each resource has the right shape (a pasted text has a title and some text; a
//      repository link names a GitHub repository);
//   3. each repository is read from GitHub (the first thing that costs a request);
//   4. all the text together fits the class's budget, because all of it is given to the TA
//      on every reply.
import {
  CLASS_RESOURCE_BUDGET,
  MAX_CLASS_NAME_LENGTH,
  MAX_RESOURCES,
  MAX_RESOURCE_TITLE_LENGTH,
} from "../shared/protocol.ts";
import { parseRepoLink, REPO_LINK_HELP, type RepoRef } from "../shared/repo-link.ts";
import { RepoReadError, type ReadRepository } from "./github.ts";
import type { ClassResource } from "./rooms.ts";

/** A refusal, with the HTTP status and a message that is safe and useful to show. */
export class ClassRequestError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ClassRequestError";
    this.status = status;
  }
}

const refuse = (message: string) => new ClassRequestError(400, message);
const count = (n: number) => n.toLocaleString("en-US");

type Pending = { kind: "text"; resource: ClassResource } | { kind: "repository"; repo: RepoRef };

export async function prepareClass(
  request: Record<string, unknown>,
  readRepository: ReadRepository,
): Promise<{ name: string; resources: ClassResource[] }> {
  // A name and a title are one line each: line breaks and runs of spaces become one space.
  const oneLine = (value: unknown) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");
  const name = oneLine(request.name);
  if (!name) throw refuse("Give the class a name.");
  if (name.length > MAX_CLASS_NAME_LENGTH) {
    throw refuse(`A class name can be at most ${MAX_CLASS_NAME_LENGTH} characters.`);
  }

  const given: unknown[] = Array.isArray(request.resources) ? request.resources : [];
  if (given.length > MAX_RESOURCES) throw refuse(`A class can have at most ${MAX_RESOURCES} resources.`);

  const pending: Pending[] = given.map((item) => {
    const r = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    if (r.kind === "repository") {
      const repo = typeof r.url === "string" ? parseRepoLink(r.url) : null;
      if (!repo) throw refuse(REPO_LINK_HELP);
      return { kind: "repository", repo };
    }
    if (r.kind === "text") {
      const title = oneLine(r.title);
      const body = typeof r.text === "string" ? r.text.trim() : "";
      if (!title) throw refuse("Give each pasted text a title, so the TA and the people in the class can refer to it.");
      if (title.length > MAX_RESOURCE_TITLE_LENGTH) {
        throw refuse(`A resource's title can be at most ${MAX_RESOURCE_TITLE_LENGTH} characters.`);
      }
      if (!body) throw refuse(`The resource "${title}" is empty. Paste its text, or remove it.`);
      return { kind: "text", resource: { kind: "text", title, source: null, body } };
    }
    throw refuse("The request wasn't understood. Reload the page and try again.");
  });

  const resources: ClassResource[] = [];
  for (const item of pending) {
    resources.push(item.kind === "text" ? item.resource : await readme(item.repo, readRepository));
  }

  const total = resources.reduce((sum, r) => sum + r.body.length, 0);
  if (total > CLASS_RESOURCE_BUDGET) {
    const largest = resources.reduce((a, b) => (b.body.length > a.body.length ? b : a));
    throw refuse(
      `These resources are ${count(total)} characters in all, and a class can hold ${count(CLASS_RESOURCE_BUDGET)}. ` +
        `The largest is "${largest.title}" (${count(largest.body.length)}). Shorten or remove one.`,
    );
  }
  return { name, resources };
}

/** A public repository's README as a resource. The repository is read now, once. */
async function readme(repo: RepoRef, readRepository: ReadRepository): Promise<ClassResource> {
  const where = `${repo.owner}/${repo.name}`;
  let snapshot;
  try {
    snapshot = await readRepository(repo);
  } catch (err) {
    // The class's maker can fix a wrong or private link (400); GitHub being unreachable or
    // limiting this server is nobody's mistake (503).
    if (err instanceof RepoReadError) throw new ClassRequestError(err.studentCanFix ? 400 : 503, err.message);
    throw err;
  }
  if (snapshot.readme === null) {
    throw refuse(`${where} has no README, so there is nothing there for the TA to read. Paste the text you want it to have instead.`);
  }
  return {
    kind: "repository",
    title: snapshot.readmeTruncated ? `${where} (README, first part only)` : `${where} (README)`,
    source: `https://github.com/${where}/tree/${snapshot.commit}`,
    body: snapshot.readme,
  };
}
