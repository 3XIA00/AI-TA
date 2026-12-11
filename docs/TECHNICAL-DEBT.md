# Technical Debt

Architectural issues, workarounds and design compromises found during development (see `CLAUDE.md`, "Technical Debt Tracking"). Each entry: issue, location, impact, workaround, fix, priority.

---

## TD-1: `just safe-commit` breaks on a multi-line commit message

- **Found**: 2026-12-11, Colloquy 5.2, on the first commit of this repository.
- **Issue**: The recipe fails with `unexpected EOF while looking for matching '''` when the message has more than one line. Every commit here has more than one line, because of the `Co-Authored-By` trailer.
- **Location**: `justfile`, recipe `safe-commit` (lines 445–468). The cause is the explanatory comment at lines 464–467, which contains the text `{{quote(message)}}`. `just` substitutes `{{…}}` everywhere in a recipe body, comments included. The quoted message is pasted into the comment line; its first line stays inside the comment, and every further line becomes shell code, starting inside an unclosed quote.
- **Impact**: The recipe that exists to make commits safe cannot be used for normal commits. Worse than failing: lines 2 onward of a commit message are run as shell. The comment was written to record that a message must never execute, and it reintroduces exactly that.
- **Workaround**: `git add -- <paths>` then `git commit -m "…" -- <paths>`: explicit paths on both commands, which is what the recipe is for.
- **Fix**: Write the comment without the braces (for example "guarded by just's quote() function"). The file comes from the template (`ADRs4AI/human-ai-collaboration-template-A`, v3.12.5), so the real fix belongs there; report it upstream and take it through `kintsugi update`. A local edit would work but shows up as drift from the template.
- **Priority**: Medium. The workaround is easy; the hazard (message text run as shell) is real for anyone who does use the recipe.

## TD-2: The in-server agent is still named "demo agent" in the code

- **Found**: 2026-12-11, Colloquy 5.2, milestone 1 (ADR-0007).
- **Issue**: The class `DemoAgent`, the setting `demoAgent`, the event field `demoAgent`, the file `src/server/demo-agent.ts` and the notice "(Demo agent: I can reply up to 20 times an hour in this room.)" are Agent Rooms' names for what is the TA here.
- **Location**: `src/server/demo-agent.ts`, `src/server/settings.ts`, `src/server/app.ts`, `src/shared/protocol.ts`, `src/client/App.tsx`, `src/client/Admin.tsx`, and the tests.
- **Impact**: A reader meets a name that says the wrong thing. A student would see "Demo agent" in the limit notice if the agent were switched on today.
- **Workaround**: None needed while the switch is off and no model key is set.
- **Fix**: Rename when milestone 2 turns it into the TA; the same change rewrites the notices.
- **Priority**: High before the agent is switched on for anyone; it is part of M2.
- **Closed 2026-12-11** (M2 step 3): renamed to `TeachingAssistant` in `src/server/ta.ts`, the setting and message field are `taOn`, and the notices are reworded for a student.

## TD-3: `README.md` is the template's README

- **Found**: 2026-12-11, Colloquy 5.2.
- **Issue**: The repository's front page describes the collaboration template, not AI-TA. It also links to `TEMPLATE-OUTPUT-GRANT.md`, which the template requires projects to delete and which is now gone. `QUICK-START.md` and `CHANGELOG.md` are the template's too.
- **Location**: `README.md` (the comment at its top says "replace me with YOUR project's README").
- **Impact**: The repository is public. A visitor, Prof. Lumbroso included, lands on a page about something else, with a dead link.
- **Workaround**: None.
- **Fix**: Write AI-TA's README (what it is, how to run it locally, the link to the live page once deployed, a lineage line for the template and for Agent Rooms).
- **Priority**: Medium; must be done before the M5 demo.
- **Closed 2026-12-11** for `README.md`: replaced with AI-TA's own, at 3XIA00's request. `QUICK-START.md` and `CHANGELOG.md` are still the template's (listed in `TODO.md`). The live-page link is owed at M5.

## TD-4: The gate needs a secret and the network

- **Found**: 2026-12-11, Colloquy 5.2, milestone 1.
- **Issue**: 25 of 28 tests need the Neon `dev` branch named by `DEV_BRANCH` in `.env`. Without it they fail, so `just gate` cannot pass on a fresh clone, for a second seat, or in GitHub's automated checks.
- **Location**: `src/server/app.test.ts`, `src/server/demo-agent.test.ts`, `src/client/App.test.tsx` (each `beforeAll`); `src/server/db.ts`.
- **Impact**: The Fifth Directive (gate green before every commit) cannot be followed wherever the secret is absent. On 2026-12-11 this held back the milestone 1 code.
- **Workaround**: Put `DEV_BRANCH` in `.env`.
- **Fix**: None planned. **Closed 2026-12-11 as an accepted limitation**: 3XIA00 chose to keep testing against Neon (ADR-0007 `QST-TEST-DB` = A). The cost is small while one machine runs the gate.
- **Priority**: Low. Comes back in M5: GitHub's automated checks need `DEV_BRANCH` as a repository secret, or run the typecheck only.

## TD-5: Conversations are kept forever

- **Found**: 2026-12-11, Colloquy 5.2, milestone 1 (ADR-0007).
- **Issue**: Agent Rooms deleted idle rooms after 30 days. That rule was removed because a review conversation is a record. Nothing replaced it, and there is no way to delete one conversation.
- **Location**: `src/server/rooms.ts`, `src/server/schema.ts`.
- **Impact**: None while only 3XIA00's own work is used. With enrolled students, keeping their words indefinitely needs a stated rule.
- **Workaround**: Delete rows by hand in the Neon console.
- **Fix**: Decide retention together with ADR-0002's open action (what Penn requires), then build it.
- **Priority**: Low now; blocking before real students.
