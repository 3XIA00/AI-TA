// For tests only: a stand-in for GitHub, so tests that start conversations don't depend on
// the network or use up GitHub's request limit. It keeps the ReadRepository contract; what
// it answers depends on the repository's name, so a test can ask for each real situation.
// (The real reader is checked against the real GitHub in github.live.test.ts.)
import { RepoReadError, type ReadRepository } from "./github.ts";

export const STAND_IN_COMMIT = "7fd1a60b01f91b314f59955a4e4d4e80d8edf11d";

export const standInRepository: ReadRepository = async (repo) => {
  if (repo.name === "private-or-missing") throw new RepoReadError("not-found");
  if (repo.name === "github-is-limiting-us") throw new RepoReadError("rate-limited");
  if (repo.name === "no-readme") return { commit: STAND_IN_COMMIT, readme: null, readmeTruncated: false };
  return {
    commit: STAND_IN_COMMIT,
    readme: `# ${repo.name}\nA project by ${repo.owner}.`,
    readmeTruncated: false,
  };
};
