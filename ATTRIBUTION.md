# Attribution: where this repository's contents come from

This file says which parts are original to AI-TA and which came from elsewhere, so nobody
has to guess. It is kept current as the project grows.

## Four sources

| Source | What it supplied | Licence / owner |
|---|---|---|
| **ADRs4AI human-AI collaboration template** | The way of working: decision records (`docs/adr/templates/`, `docs/METHODOLOGY.md`), the crew and inbox layer (`docs/inbox/`), Claude Code skills (`.claude/skills/`), helper scripts (`scripts/`), the `justfile`, repo metadata (`LICENSE`, `NOTICE`, `kintsugi.yaml`; its `CITATION.cff` and `.zenodo.json` were removed, see below). No application code. | Jérémie Lumbroso and the ADRs4AI crews, Apache-2.0. Source: <https://github.com/ADRs4AI/human-ai-collaboration-template-A> |
| **Agent Rooms** (`my-first-ai-harness`) | The starting point of the application code: room server, chat page, shared message types, the in-server agent and its model call, tests, and build configuration. Copied at commit `c59c435` on 2026-12-11 and adapted from there (ADR-0004, QST-REUSE = A). | 3XIA00, who built it with Claude (Anthropic) as an AI pair programmer. Source: <https://github.com/3XIA00/my-first-ai-harness> |
| **vibe-learn** and **Vibe Learning** | The teaching method the TA follows: `src/agent/vibe-learn/` is an English translation (2026-12-11) of `vibe-learn`, a Claude skill written in Chinese by 3XIA00 (ADR-0009, ADR-0010 step L1). 3XIA00 wrote the skill with Vibe Learning, an app, as its inspiration, and had changed it further before this project began; it is not a copy of the app or of its files (3XIA00, 2026-12-11). One rule was added in this repository (ADR-0012). | The skill: 3XIA00, included and changed here with its author's permission. Vibe Learning: Tasihi89, MIT. The skill names that project as its source, so its notice is kept in `src/agent/vibe-learn/LICENSE-vibe-learning.txt`. Source: <https://github.com/Tasihi89/vibe-learning> |
| **This repository** | Everything about being an AI teaching assistant: the design record in `docs/adr/0001` onward, and every change made to the copied code after the commit that introduced it. | 3XIA00, with Claude (Anthropic) in Claude Code under the seat name "Colloquy 5.2" (model `claude-fable-5-2`). Commits Claude contributed to carry a `Co-Authored-By: Claude …` trailer. Apache-2.0 since 2026-12-11 (ADR-0016). |

## Copied from Agent Rooms at `c59c435`

Brought in unmodified by one commit ("copy Agent Rooms base"), so `git log` shows every later
change as a change of this project:

- `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`
- `src/shared/` — the message types the page and server share
- `src/server/` — room server, database, settings, in-server agent, tests
- `src/agent/` — model call, conversation building, persona, tests
- `src/client/` — the chat page and owner page, tests

Not copied: Agent Rooms' ADR dashboard tool (`src/tools/adr-home/`), its preview image, and
its own design record. Its deployment workflow was not part of the copy; `.github/workflows/pages.yml`
was adapted from it on 2026-12-11 (a check that the server's address is set and a typecheck
were added, its link-preview setting left out).

## Removed or replaced after the copy

Recorded in the milestone ADRs as it happens.

- **Milestone 1** (ADR-0007): removed the outside-agent endpoint and the stand-alone agent
  program (`src/server/mcp.ts`, `src/agent/harness.ts`, `src/agent/index.ts` and their tests),
  room expiry (`src/server/expiry.test.ts` and the code behind it), and two dependencies;
  renamed Agent Rooms to AI-TA; replaced `src/agent/persona.md` with a placeholder. Comments
  that cite Agent Rooms' own decision records now say "Agent Rooms ADR-00NN"; those records
  live in the Agent Rooms repository, not here.
- **Milestone 2** (ADR-0008): the in-server "demo agent" became the TA (`src/server/ta.ts`),
  and the placeholder persona became this project's own instructions.
- **The learning TA** (ADR-0009, ADR-0010 step L2): a room now belongs to a class with
  resources (`src/server/classes.ts`, new tables), and the page's first screen creates a
  class. The room, live messages, reconnecting and the owner switch are still Agent Rooms'
  design.
- **When the TA answers** (ADR-0010 step L3): three things were taken from later work in
  Agent Rooms, at its commit `40ede5e` (its ADR-0013), and rewritten into `src/server/ta.ts`
  and `src/agent/conversation.ts`: waiting for a quiet moment before answering, the model's
  `[no reply]`, and remembering which messages a turn has dealt with (which fixes a message
  lost while the agent was writing). The small model that decides in a shared room
  (`src/agent/reply-decision.ts`) is this project's own.
- **Attached files, the message box and reading by size** (ADR-0014): taken from later work
  in Agent Rooms (its ADR-0013), with the tests: the multi-line message box (its commit
  `06da2bc`), attaching a `.txt` or `.md` file (`9d64f8f`), the paperclip button (`3f00fed`,
  `746fe07`) and the reading budget (`9526ed0`). They went into `src/client/App.tsx`,
  `src/server/rooms.ts`, `src/agent/conversation.ts` and `src/shared/protocol.ts`. Changed
  here: the budget is 30,000 tokens and not 60,000, the TA is told how to treat a file, and the
  shared-room decision sees a file's name only. Agent Rooms' running summary and its choice
  of effort by input length were not taken.
- **The model and the daily limit** (ADR-0011): the list of prices, the count of what each
  model call cost and the limit in dollars (`src/agent/prices.ts`, `src/server/spending.ts`,
  the `model_calls` table, the owner page's limit) are this project's own.
- **Answering in parts** (ADR-0012): one rule added to the translated skill
  (`src/agent/vibe-learn/SKILL.md`), written here.
- **Drawings and Markdown** (ADR-0013, step L4): the code that rebuilds a drawing from an
  allow-list and shows the TA's message (`src/client/drawing.ts`, `src/client/TaMessage.tsx`)
  is this project's own. The rules the TA is given for drawing
  (`src/agent/page-instructions.md`) are this project's own too.
- **Deployment** (ADR-0010 step L5): `render.yaml`, `DEPLOY.md` (the guide for running a
  copy) and the statement on the page of what is stored are this project's own.
  `.github/workflows/pages.yml` is adapted from Agent Rooms' workflow (see above); the
  address for deletion requests that it builds into the page was added here.

## Libraries

Used through `npm`, not copied into this repository; each keeps its own licence in
`node_modules/` and is named in `package.json`.

- From Agent Rooms' `package.json`: React, Vite, Vitest, `pg`, `ws`, TypeScript, jsdom and
  Testing Library, among others.
- Added by this project (2026-12-11, ADR-0013): `react-markdown`, `remark-gfm` and
  `remark-breaks`, all MIT, which show the TA's text as Markdown.

## Services the running site uses

Not part of the repository's contents, named here so nobody has to guess what answers.

- The TA's answers are written by a model called through **OpenRouter**: by default
  **Claude Sonnet 5.5** (Anthropic), and **Claude Haiku 5.5** for deciding whether a message
  in a shared room is meant for the TA (ADR-0011).
- The page is served by **GitHub Pages**, the server runs on **Render**, the database is
  **Neon** Postgres (ADR-0003).

## Licensing

The whole repository is under the Apache License 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)).

- **The template's files** came under it and stay under it, with the template's notice.
- **AI-TA's own work** has been under it since 2026-12-11, by 3XIA00's decision (ADR-0016):
  the application under `src/`, the design record, the vignettes, the guides, and the English
  text of the `vibe-learn` skill in `src/agent/vibe-learn/`. That includes the code that
  began as a copy of Agent Rooms, which is 3XIA00's own; Agent Rooms itself, in its own
  repository, is not changed by this. Nor is the Chinese original of the skill, which is not
  in this repository.
- **Vibe Learning** (Tasihi89, MIT) is named by the skill as its source; its notice stays in
  `src/agent/vibe-learn/LICENSE-vibe-learning.txt`.
- **Libraries** keep their own licences.

## Template files changed in this repository

Apache-2.0 asks that changes to licensed files be stated.

- `NOTICE` — a section for AI-TA was put before the template's notice, which is kept
  unchanged below it (2026-12-11, ADR-0016).

- `.gitignore` — added rules for secrets, build output, local tool state, screenshots of
  real conversations and the outputs of check scripts.
- `docs/inbox/agent-sessions.json` — the crew registry, with this project's seat.
- `.vscode/settings.json` — `adrManager.humanName` set.
- `CLAUDE.md`, `docs/inbox/ONBOARDING.md` — the template's placeholders filled in with this
  project's name, people, goal and verification gate.
- `justfile` — the `gate` recipe also runs `npm run check`.
- `README.md` — the template's README replaced by this project's own.
- `TEMPLATE-OUTPUT-GRANT.md` — deleted, as the template requires of projects made from it.
- `CITATION.cff`, `.zenodo.json` — deleted on 2026-12-11 (ADR-0016, QST-CITATION-FILES). They
  gave the template's title, author and DOI, so GitHub's "Cite this repository" button cited
  the template as if it were this project. The template's own `kintsugi.yaml` says these two
  files describe the template only and should not stay in a project made from it.

`.gitattributes`, `.tool-versions`, `.node-version`, `kintsugi.lock`, `TODO.md`,
`docs/TECHNICAL-DEBT.md`, `ATTRIBUTION.md`, `FEEDBACK-REQUESTED.md`, `render.yaml`,
`.github/workflows/pages.yml` and everything under `scripts/ephemeral/` are new files, not
template files. `QUICK-START.md`, `CHANGELOG.md` and `init-prompt.md` are still the
template's own and do not describe this project.
