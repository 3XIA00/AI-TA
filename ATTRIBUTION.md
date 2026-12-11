# Attribution: where this repository's contents come from

This file says which parts are original to AI-TA and which came from elsewhere, so nobody
has to guess. It is kept current as the project grows.

## Four sources

| Source | What it supplied | Licence / owner |
|---|---|---|
| **ADRs4AI human-AI collaboration template** | The way of working: decision records (`docs/adr/templates/`, `docs/METHODOLOGY.md`), the crew and inbox layer (`docs/inbox/`), Claude Code skills (`.claude/skills/`), helper scripts (`scripts/`), the `justfile`, repo metadata (`LICENSE`, `NOTICE`, `CITATION.cff`, `.zenodo.json`, `kintsugi.yaml`). No application code. | Jérémie Lumbroso and the ADRs4AI crews, Apache-2.0. Source: <https://github.com/ADRs4AI/human-ai-collaboration-template-A> |
| **Agent Rooms** (`my-first-ai-harness`) | The starting point of the application code: room server, chat page, shared message types, the in-server agent and its model call, tests, and build configuration. Copied at commit `c59c435` on 2026-12-11 and adapted from there (ADR-0004, QST-REUSE = A). | 3XIA00, who built it with Claude (Anthropic) as an AI pair programmer. Source: <https://github.com/3XIA00/my-first-ai-harness> |
| **vibe-learn** and **Vibe Learning** | The teaching method the TA follows: `src/agent/vibe-learn/` is an English translation (2026-12-11) of `vibe-learn`, a Claude skill written in Chinese by 3XIA00, which is adapted from the answering rules of Vibe Learning (ADR-0009, ADR-0010 step L1). | The skill: 3XIA00, included by its author. Vibe Learning: Tasihi89, MIT; notice in `src/agent/vibe-learn/LICENSE-vibe-learning.txt`. Source: <https://github.com/Tasihi89/vibe-learning> |
| **This repository** | Everything about being an AI teaching assistant: the design record in `docs/adr/0001` onward, and every change made to the copied code after the commit that introduced it. | 3XIA00, with Claude (Anthropic) in Claude Code under the seat name "Colloquy 5.2". Commits Claude contributed to carry a `Co-Authored-By: Claude …` trailer. |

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

## Template files changed in this repository

Apache-2.0 asks that changes to licensed files be stated.

- `.gitignore` — added rules for secrets, build output and local tool state.
- `docs/inbox/agent-sessions.json` — the crew registry, with this project's seat.
- `.vscode/settings.json` — `adrManager.humanName` set.
- `CLAUDE.md`, `docs/inbox/ONBOARDING.md` — the template's placeholders filled in with this
  project's name, people, goal and verification gate.
- `justfile` — the `gate` recipe also runs `npm run check`.
- `README.md` — the template's README replaced by this project's own.
- `TEMPLATE-OUTPUT-GRANT.md` — deleted, as the template requires of projects made from it.

`.gitattributes`, `.tool-versions`, `.node-version`, `kintsugi.lock`, `TODO.md` and
`docs/TECHNICAL-DEBT.md` are new files, not template files.
