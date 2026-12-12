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
- **Update 2026-12-11** (ADR-0009, ADR-0010): the grading purpose is gone, so the reason is now simply that people's words are kept. It applies to classes and their resources too. Deleting a class row removes its room, resources and messages. The rule and a "delete this class" action are listed after phase 1; the page must say what is kept before anyone but 3XIA00 uses it.

## TD-6: Databases from before classes keep unused columns and a table

- **Found**: 2026-12-11, Colloquy 5.2, ADR-0010 step L2.
- **Issue**: ADR-0008 added `rooms.repo_owner`, `rooms.repo_name`, `rooms.mode` and the table `repo_snapshots`. Classes replaced them, and the schema file no longer creates them. A database created before this change (the Neon `dev` branch, and `main` if the server was ever started against it) still has them, with rows from earlier trials. A database created now does not. So two databases running the same code have different shapes.
- **Location**: `src/server/schema.ts` (the comment above `ALTER TABLE rooms ADD COLUMN IF NOT EXISTS class_id`).
- **Impact**: None on behaviour: nothing reads or writes them, and `mode` has a default. The cost is confusion for whoever looks at the database, and old rooms without a class that still open as a plain "Conversation".
- **Workaround**: None needed.
- **Fix**: Drop them by hand once, when 3XIA00 agrees that the trial rows can go: `DROP TABLE repo_snapshots; ALTER TABLE rooms DROP COLUMN repo_owner, DROP COLUMN repo_name, DROP COLUMN mode;` and delete rooms whose `class_id` is null. I did not put this in the migration that runs on every server start, because a migration that deletes data without being asked is the wrong default.
- **Priority**: Low. Do it before the first deployment (L8), so production starts clean.

## TD-7: The TA answers every message in a room with several people (closed 2026-12-11)

- **Closed**: 2026-12-11, step L3. In a room where more than one person has written, a small model decides whether the TA answers, and a message that names the TA is always answered (`src/agent/reply-decision.ts`, `src/server/ta.ts`).
- **Found**: 2026-12-11, Colloquy 5.2, ADR-0010 step L2.
- **Issue**: Rooms now hold several people, and the TA still replies to every message from any of them, as it did when rooms were one-to-one.
- **Location**: `src/server/ta.ts` (`#turn`).
- **Impact**: In a group, the TA interrupts people talking to each other, and the room's 20 replies an hour are used up quickly.
- **Workaround**: Use a class alone, or switch the TA off on the owner page.
- **Fix**: The rule chosen in ADR-0010 QST-WHO-TA-ANSWERS, built in step L3.
- **Priority**: Medium; it waits on 3XIA00's answer.

## TD-8: Every model is called with the same settings

- **Found**: 2026-12-11, Colloquy 5.2, ADR-0015 (model choice).
- **Issue**: A person can now choose among several models, but the call is the same for all of them: 8,000 tokens to write, medium effort, 120 seconds. These were set for Claude Sonnet 5.5. In the model trial (ADR-0011) Gemini 4 Hydrogen wrote 6,000 to 8,500 tokens a reply and took 37 to 54 seconds, so some of its answers will be cut off at 8,000. The check of 2026-12-11 (ADR-0015) confirmed it: Gemini 4 Neon used all 8,000 tokens in one answer of three and lost its drawing, and Gemini 4 Carbon did not answer within 120 seconds at all, so it was taken off the list.
- **Location**: `src/server/index.ts` (the `openRouterReplier` for replies), `src/shared/models.ts` (the list has no settings per model).
- **Impact**: A cut-off answer loses its drawing: the page shows a note in its place (ADR-0013), and the call is still paid for.
- **Workaround**: The owner does not tick a model that is cut off often.
- **Fix**: Settings per model in `src/shared/models.ts` (room to write, effort), chosen after reading each model's answers.
- **Priority**: Low until the owner offers a model other than the default; then Medium.
