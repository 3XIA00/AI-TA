// Reading a student's public repository from GitHub (ADR-0008, step 2). The only file that
// knows GitHub's API. Two requests per read: the newest commit (which also tells us whether
// the repository exists, is public, and has anything in it), then the README at that commit.
//
// Without a token GitHub allows 60 requests an hour from one address, so about 30 reads.
// GITHUB_TOKEN raises that to 5,000 and is needed before a class uses this.
import type { RepoRef } from "../shared/repo-link.ts";

/** How much of a README the TA is given (ADR-0008). Longer ones are cut, and both sides are told. */
export const README_LIMIT = 30_000;

/** What the server knows about a repository at one moment. */
export interface RepoSnapshot {
  /** The commit that was read: the full 40-character id. */
  commit: string;
  /** The README's text, cut to README_LIMIT; null if the repository has none. */
  readme: string | null;
  readmeTruncated: boolean;
}

export type RepoReadErrorKind =
  | "not-found" // no such repository, or it is private (GitHub answers the same for both)
  | "empty" // the repository exists but nothing has been pushed
  | "rate-limited" // GitHub is limiting this server
  | "unreachable"; // network trouble, a timeout, or GitHub having a bad day

const MESSAGES: Record<RepoReadErrorKind, string> = {
  "not-found":
    "GitHub has no public repository at that address. Check the link. If the repository is private, make it public first.",
  empty: "That repository is empty. Push your work to it, then start again.",
  "rate-limited": "GitHub is limiting how often this server may read repositories. Try again in a few minutes.",
  unreachable: "Couldn't reach GitHub just now. Try again in a moment.",
};

/** A problem reading a repository, with a message that is safe and useful to show the student. */
export class RepoReadError extends Error {
  readonly kind: RepoReadErrorKind;
  constructor(kind: RepoReadErrorKind) {
    super(MESSAGES[kind]);
    this.name = "RepoReadError";
    this.kind = kind;
  }
  /** Is this the student's to fix (400) or the server's surroundings (503)? */
  get studentCanFix(): boolean {
    return this.kind === "not-found" || this.kind === "empty";
  }
}

export type ReadRepository = (repo: RepoRef) => Promise<RepoSnapshot>;

export interface GithubReaderOptions {
  /** A GitHub token, for the higher request limit. Never needed to read public repositories. */
  token?: string;
  /** For tests: stands in for the network. */
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const API = "https://api.github.com";

export function githubReader(options: GithubReaderOptions = {}): ReadRepository {
  const doFetch = options.fetch ?? fetch;

  async function get(path: string, accept: string): Promise<Response> {
    let res: Response;
    try {
      res = await doFetch(`${API}${path}`, {
        headers: {
          Accept: accept,
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "repository-reader",
          ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
        },
        signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
      });
    } catch {
      throw new RepoReadError("unreachable");
    }
    // GitHub signals its limits with 429, or with 403 and a "remaining: 0" header.
    if (res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0")) {
      throw new RepoReadError("rate-limited");
    }
    if (res.status >= 500) throw new RepoReadError("unreachable");
    return res;
  }

  return async function readRepository(repo) {
    const base = `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}`;

    const commits = await get(`${base}/commits?per_page=1`, "application/vnd.github+json");
    if (commits.status === 409) throw new RepoReadError("empty");
    if (!commits.ok) throw new RepoReadError("not-found");
    const list = (await commits.json().catch(() => null)) as Array<{ sha?: unknown }> | null;
    const commit = Array.isArray(list) ? list[0]?.sha : undefined;
    if (typeof commit !== "string" || !/^[0-9a-f]{40}$/.test(commit)) throw new RepoReadError("empty");

    // "raw" asks for the README's text itself instead of a description of the file.
    const readme = await get(`${base}/readme?ref=${commit}`, "application/vnd.github.raw+json");
    if (readme.status === 404) return { commit, readme: null, readmeTruncated: false };
    if (!readme.ok) throw new RepoReadError("unreachable");
    const text = await readme.text();
    return {
      commit,
      readme: text.slice(0, README_LIMIT),
      readmeTruncated: text.length > README_LIMIT,
    };
  };
}
