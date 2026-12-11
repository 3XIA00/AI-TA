// How the reader turns GitHub's answers into something a student can act on (ADR-0008,
// step 2). GitHub is stood in for by a function that answers the way GitHub documents; the
// two happy-and-missing cases are also checked against the real service in
// github.live.test.ts. Each case here is a situation a student will really be in.
import { describe, expect, it } from "vitest";
import { githubReader, README_LIMIT, RepoReadError, type RepoReadErrorKind } from "./github.ts";

const COMMIT = "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d";
const REPO = { owner: "mina", name: "final-project" };

interface Canned {
  status: number;
  body?: string;
  headers?: Record<string, string>;
}

/** A stand-in for GitHub: one canned answer for the commits request, one for the README. */
function github(commits: Canned, readme: Canned = { status: 404 }) {
  const seen: Array<{ url: string; headers: Record<string, string> }> = [];
  const fetchStandIn = (async (url: string | URL | Request, init?: RequestInit) => {
    seen.push({ url: String(url), headers: (init?.headers ?? {}) as Record<string, string> });
    const canned = String(url).includes("/commits") ? commits : readme;
    return new Response(canned.body ?? "", { status: canned.status, headers: canned.headers });
  }) as typeof fetch;
  return { fetchStandIn, seen };
}

const oneCommit: Canned = { status: 200, body: JSON.stringify([{ sha: COMMIT }]) };

async function kindOf(attempt: Promise<unknown>): Promise<RepoReadErrorKind | "no error"> {
  try {
    await attempt;
    return "no error";
  } catch (err) {
    if (err instanceof RepoReadError) return err.kind;
    throw err;
  }
}

describe("reading a repository from GitHub", () => {
  it("returns the commit it read and the README's text", async () => {
    const { fetchStandIn, seen } = github(oneCommit, { status: 200, body: "# Final project\nA maze solver." });
    const snapshot = await githubReader({ fetch: fetchStandIn })(REPO);
    expect(snapshot).toEqual({ commit: COMMIT, readme: "# Final project\nA maze solver.", readmeTruncated: false });
    // The README is read at that same commit, so the two cannot disagree if the student pushes meanwhile.
    expect(seen[1]!.url).toContain(`/repos/mina/final-project/readme?ref=${COMMIT}`);
  });

  it("says a private or mistyped repository was not found, which the student can fix", async () => {
    const { fetchStandIn } = github({ status: 404 });
    const attempt = githubReader({ fetch: fetchStandIn })(REPO);
    expect(await kindOf(attempt)).toBe("not-found");
    await attempt.catch((err: RepoReadError) => {
      expect(err.studentCanFix).toBe(true);
      expect(err.message).toContain("make it public");
    });
  });

  it("says a repository with nothing pushed is empty", async () => {
    const { fetchStandIn } = github({ status: 409 });
    expect(await kindOf(githubReader({ fetch: fetchStandIn })(REPO))).toBe("empty");
  });

  it("works for a repository with no README: the TA will know only what the student tells it", async () => {
    const { fetchStandIn } = github(oneCommit, { status: 404 });
    expect(await githubReader({ fetch: fetchStandIn })(REPO)).toEqual({
      commit: COMMIT,
      readme: null,
      readmeTruncated: false,
    });
  });

  it("cuts a very long README and says so, so the model's bill has a ceiling", async () => {
    const { fetchStandIn } = github(oneCommit, { status: 200, body: "x".repeat(README_LIMIT + 500) });
    const snapshot = await githubReader({ fetch: fetchStandIn })(REPO);
    expect(snapshot.readme).toHaveLength(README_LIMIT);
    expect(snapshot.readmeTruncated).toBe(true);
  });

  it("tells GitHub's limit apart from a missing repository, so the student isn't told to fix their link", async () => {
    const limited = github({ status: 403, headers: { "x-ratelimit-remaining": "0" } });
    const attempt = githubReader({ fetch: limited.fetchStandIn })(REPO);
    expect(await kindOf(attempt)).toBe("rate-limited");
    await attempt.catch((err: RepoReadError) => expect(err.studentCanFix).toBe(false));

    const down = github({ status: 502 });
    expect(await kindOf(githubReader({ fetch: down.fetchStandIn })(REPO))).toBe("unreachable");
  });

  it("sends the token only when one is configured", async () => {
    const without = github(oneCommit);
    await githubReader({ fetch: without.fetchStandIn })(REPO);
    expect(without.seen[0]!.headers.Authorization).toBeUndefined();

    const withToken = github(oneCommit);
    await githubReader({ fetch: withToken.fetchStandIn, token: "ghp_example" })(REPO);
    expect(withToken.seen[0]!.headers.Authorization).toBe("Bearer ghp_example");
  });
});
