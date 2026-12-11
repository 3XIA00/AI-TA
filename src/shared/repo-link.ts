// Reading the link a student pastes (ADR-0008, step 1). Shared, so the page can say "that
// isn't a repository link" at once and the server, which never trusts the page, checks again.
//
// Only github.com, and only the form that names a repository (ADR-0004: the work is a public
// GitHub repository). Whether the repository exists and is public is a separate question,
// answered by asking GitHub when the conversation starts.

export interface RepoRef {
  owner: string;
  name: string;
}

// GitHub's own rules: an account name is letters, digits and single hyphens, up to 39 long;
// a repository name is letters, digits, dot, hyphen and underscore, up to 100 long.
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;

/**
 * The repository a pasted link points at, or null if it isn't a GitHub repository link.
 * Accepts what people actually paste: with or without https://, with www., with a trailing
 * slash or `.git`, and links to a page inside the repository (…/tree/main, …/blob/…/README.md).
 */
export function parseRepoLink(input: string): RepoRef | null {
  const text = input.trim();
  if (!text || /\s/.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.hostname.toLowerCase().replace(/^www\./, "") !== "github.com") return null;
  const [owner, rawName] = url.pathname.split("/").filter(Boolean);
  if (!owner || !rawName) return null;
  const name = rawName.replace(/\.git$/i, "");
  if (!OWNER.test(owner) || !NAME.test(name) || name === "." || name === "..") return null;
  return { owner, name };
}

export const REPO_LINK_HELP =
  "That doesn't look like a link to a GitHub repository. It should look like https://github.com/your-name/your-project.";
