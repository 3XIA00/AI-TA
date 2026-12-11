// What students paste into the start form, and what must be turned away before the server
// spends anything on it (ADR-0008, step 1).
import { describe, expect, it } from "vitest";
import { parseRepoLink } from "./repo-link.ts";

describe("reading a pasted repository link", () => {
  it("finds the repository in the forms people copy from a browser or from git", () => {
    const expected = { owner: "octo-cat", name: "final_project.v2" };
    for (const pasted of [
      "https://github.com/octo-cat/final_project.v2",
      "  https://github.com/octo-cat/final_project.v2/  ", // copied with spaces and a slash
      "github.com/octo-cat/final_project.v2", // typed without https://
      "https://www.github.com/octo-cat/final_project.v2",
      "https://github.com/octo-cat/final_project.v2.git", // the clone address
      "https://github.com/octo-cat/final_project.v2/tree/main/src", // copied from inside the repository
      "https://github.com/octo-cat/final_project.v2/blob/main/README.md#usage",
    ]) {
      expect(parseRepoLink(pasted), pasted).toEqual(expected);
    }
  });

  it("turns away links that do not name a GitHub repository", () => {
    for (const pasted of [
      "",
      "my project",
      "https://github.com/octo-cat", // a profile, not a repository
      "https://gitlab.com/octo-cat/final-project", // another site (not supported yet)
      "https://github.com.evil.example/octo-cat/final-project", // a look-alike address
      "https://evil.example/github.com/octo-cat/final-project",
      "git@github.com:octo-cat/final-project.git", // needs an SSH key; the server has none
      "file:///etc/passwd",
      "https://github.com/-bad-/repo",
      "https://github.com/octo-cat/..",
    ]) {
      expect(parseRepoLink(pasted), pasted).toBeNull();
    }
  });
});
