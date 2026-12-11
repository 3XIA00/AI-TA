// LIVE test: reads a real public repository from GitHub (ADR-0008, step 2). Free, but it
// needs the network and counts against GitHub's limit of 60 requests an hour without a
// token, so it is NOT part of `just gate`:
//   LIVE=1 npx vitest run src/server/github.live.test.ts
// It checks what only the real service can tell us: that the two addresses and headers in
// github.ts are accepted, and that GitHub answers a missing repository the way we assume.
import { describe, expect, it } from "vitest";
import { githubReader, RepoReadError } from "./github.ts";

const read = githubReader();

describe("GitHub (live)", () => {
  it("reads the newest commit and the README of a public repository", async () => {
    // GitHub's own long-standing example repository.
    const snapshot = await read({ owner: "octocat", name: "Hello-World" });
    console.log(`live: commit ${snapshot.commit}, README ${JSON.stringify(snapshot.readme)}`);
    expect(snapshot.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(snapshot.readme).toContain("Hello World");
    expect(snapshot.readmeTruncated).toBe(false);
  });

  it("reports a repository that does not exist as 'not-found'", async () => {
    const attempt = read({ owner: "octocat", name: "no-such-repository-ai-ta-check" });
    await expect(attempt).rejects.toBeInstanceOf(RepoReadError);
    await expect(attempt).rejects.toMatchObject({ kind: "not-found" });
  });
});
