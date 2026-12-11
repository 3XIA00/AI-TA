<!-- adr template version: "adr-madr 3.12.0" -->

# Milestone 1: the Agent Rooms base, what was kept and what was removed

* Status: accepted
* Deciders: 3XIA00 (go-ahead on the ADR-0006 plan, 2026-12-11); Colloquy 5.2 (the choices below, made while adapting the code)
* Date: 2026-12-11

Technical Story: ADR-0006, milestone M1 ("The base"). Source: Agent Rooms at commit `c59c435`, copied unmodified in commit `72d9a4c` (see `ATTRIBUTION.md`).

## TL;DR

The copied Agent Rooms code is now a one-to-one conversation room with no outside agents and no room expiry, renamed to AI-TA. `just gate` is green: typecheck plus 29 tests against the Neon `dev` branch (QST-TEST-DB = A), and the real server starts and creates a room. The adapted code is committed (`b72f4f6`), with one bug fix the first gate run forced (`9380795`: migrations colliding on an empty database). **One part of the milestone's "done when" is still open: a person, in a browser, opening a conversation and exchanging messages.** The tests do this with the real page in a simulated browser; nobody has done it by hand yet.

## Context and Problem Statement

ADR-0004 decided to copy and adapt Agent Rooms rather than depend on it. Agent Rooms does more than AI-TA needs: outside agents join over a separate endpoint, rooms expire, and an in-server "demo agent" steps aside for outside agents. ADR-0006 named the three removals (outside-agent endpoint, room expiry, the ADR dashboard tool). Doing them raised smaller choices the plan did not spell out. This record lists them so that nobody has to reconstruct them from the diff.

## Decision Drivers

* One-to-one rooms only: one student and the TA (ADR-0004).
* Keep Agent Rooms' regression tests wherever the behaviour they protect still exists.
* A small, readable diff against the unmodified copy: remove and rename now, redesign in the milestone that needs it.
* The repository is public: no secret and no student data in any file.

## Decision Outcome

### Removed

| What | Files | Why |
|---|---|---|
| The outside-agent endpoint and the stand-alone agent program | `src/server/mcp.ts`, `mcp.test.ts`, `src/agent/harness.ts`, `harness.test.ts`, `src/agent/index.ts`; `agentPresence`, `joinAsAgent`, `leaveAsAgent`, `onAgentJoined` in `rooms.ts`; `AGENT_TOKEN` | ADR-0004: the only agent in a room is the TA, and it runs inside the server. An endpoint that lets another program post into a student's conversation is a risk with no use here. |
| The "leave when a real agent joins" rule and its switch | `demo-agent.ts`, `settings.ts`, `Admin.tsx`, two tests | It existed only for outside agents. |
| The `left_at` column on participants | `schema.ts`, `rooms.ts` | Nothing leaves a room any more. |
| Room expiry and "keep forever" | `expiry.test.ts`; `deleteExpiredRooms`, `isKept`, `setKept`, `onKeptChanged`; the `setKeep` and `expiry` messages; `rooms.keep_forever`; the expiry label, the expiry setting and "Clean up now" on the owner page | A review conversation is a record that a grade suggestion rests on. Deleting it after 30 idle days is the wrong default. How long conversations are kept is a data-retention decision, and it belongs with the open action in ADR-0002 (what Penn requires), not with a setting inherited from a demo site. |
| The dependencies `@modelcontextprotocol/sdk` and `zod` | `package.json`, `package-lock.json` | Only the removed files used them. 95 installed packages fewer. |
| Link-preview tags and the preview image | `src/client/index.html` | They described Agent Rooms. AI-TA gets its own when it is deployed (M5). |
| The fallback for an older way of remembering a visitor's name, and its test | `identity.ts`, `App.test.tsx` | It protected Agent Rooms visitors from before a change in that project. No AI-TA browser has ever stored the old form. |

Not copied in the first place: `src/tools/adr-home/` (the ADR dashboard), `.github/`, the preview image.

### Renamed

* "Agent Rooms" → "AI-TA" in the page, `package.json` and the title sent to OpenRouter. The browser storage keys are `aiTa.*`.
* Page text: "Create a room" → "Start a conversation"; "Copy invite link" → "Copy link" (there is nobody to invite to a one-to-one room; the link is how the student comes back); "The demo agent is resting…" → "The TA is resting right now, so nobody will reply here yet."
* The message for a link that leads nowhere no longer mentions expiry.
* The agent's default name is "TA", set by `AGENT_NAME` (was `DEMO_AGENT_NAME`).
* 78 comments that cited Agent Rooms' decision records as "ADR-0004", "ADR-0009" and so on now say "Agent Rooms ADR-0004". Unqualified, they would have pointed at this repository's records with the same numbers, which say something else.

### Kept as it was, on purpose

* **The in-server agent is still called `DemoAgent` in the code**, with its `demoAgent` switch and its "(Demo agent: I can reply up to 20 times an hour…)" notice. M2 turns it into the TA and rewrites those parts anyway; renaming first would double the diff for no behaviour change.
* **The owner page at `#/admin`**, now with one switch (agent on/off) and the usage line. M4 grows it into the settings page of ADR-0005.
* **Caps**: 20 replies an hour per room, 300 a day in total. ADR-0003 requires caps before anything public; M2 revisits the numbers for a review conversation.
* **Resume and reconnect**: a student who reloads the page or loses the connection comes back as the same participant and sees what they missed.
* **The switch is off by default**, so a fresh server never spends money by surprise.

### Added

* One test: the agent is one participant in a room however many replies it gives. With the "leave" rule gone, this is the property that the two removed tests covered indirectly.
* `src/agent/persona.md` is a short placeholder (a TA that says it cannot see the student's work yet). M2 writes the real default instructions.
* `just gate` now runs `npm run check` (typecheck + tests) after the template's own checks, and `CLAUDE.md`'s Fifth Directive names it.

### Template housekeeping done so the gate can pass

* Filled the instantiation placeholders in `CLAUDE.md` and `docs/inbox/ONBOARDING.md` (project name, people, goal, the gate and what it catches) and removed the "Instantiating this template?" note from `CLAUDE.md`, as that note asks.
* Deleted `TEMPLATE-OUTPUT-GRANT.md`. The template's own check fails while the file exists in a project made from it; the grant itself stays in force at the template's repository.
* Ran `kintsugi adopt --apply`, which wrote `kintsugi.lock` (which version of each template file this repository started from). It was run before the edits to `CLAUDE.md` and `justfile`, so the lock records their true starting point.

### Positive Consequences

* The server has one kind of agent and no way for an outside program to join a conversation.
* The schema has no column that the code does not use.
* Typecheck passes; `npm run build` produces the page (229 kB of JavaScript, 72 kB gzipped).

### Negative Consequences

* Conversations are now kept until someone deletes them. A retention rule is owed before real students use this (ADR-0002).
* `README.md` is still the template's README and still links to the deleted grant file. It should be replaced with AI-TA's own README; not done in this milestone.
* Names in the code (`DemoAgent`, `demoAgent`) do not match what the thing is until M2.

## Verification, stated exactly

| Check | Result on 2026-12-11 |
|---|---|
| `just gate` (instantiate-check, registry validation, typecheck, tests) | green |
| Tests | 29 of 29 pass against the Neon `dev` branch: `conversation.test.ts` 3, `app.test.ts` 10, `demo-agent.test.ts` 6, `App.test.tsx` 10 |
| `npm run build` | passes |
| The real server (`node src/server/index.ts`) on a spare port | starts; `/api/health` answers; `POST /api/rooms` creates a room; the owner page answers 503 with no `ADMIN_TOKEN`; a request from another website is refused with 403 |
| A person opens a conversation in a browser and exchanges messages | **not done by hand.** `App.test.tsx` does it with the real page in jsdom over a real WebSocket; a real browser is 3XIA00's to try (`npm run dev`, then `http://localhost:5173`) |
| The in-server agent answering with the real model | **not tried** (that is M2; `npm run test:live` costs a fraction of a cent and is not part of the gate) |

History of this section: on first writing, 25 tests had not run because `DEV_BRANCH` was not in `.env`, and the adapted code was held back uncommitted under the Fifth Directive. When the tests could run, the hold turned out to matter: see the two notes about the first gate run below, and `docs/vignettes/2026-12-11-the-first-gate-run.md`.

## Open question

### QST-TEST-DB: Where should the tests' database live?
- Status: answered
- Why asking: Agent Rooms ran its tests against the Neon `dev` branch, and AI-TA inherited that. Today it stopped me: 25 of 28 tests could not run, because the database address is in `.env` and was not in place, and this seat is (rightly) not allowed to read that file. The same will happen to any second seat, to a fresh clone, and to GitHub's automated checks in M5 unless the secret is handed to each of them. The tests also use the free plan's compute hours and need the network.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — neon-dev-branch**: Keep it as inherited. Tests run against the Neon `dev` branch named by `DEV_BRANCH` in `.env`.
- **B — local-postgres**: Tests start a temporary Postgres on the machine that runs them (an npm package that carries the Postgres programs, about 100 MB, development only). No secret, no network, nothing of Neon's used.
- **C — local-by-default**: B when `DEV_BRANCH` is not set, A when it is. The gate runs anywhere; setting `DEV_BRANCH` checks against the real Neon.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**C — local-by-default.** *Rationale*: The gate is the rule that every commit must pass (Fifth Directive). A gate that only runs where a secret has been placed fails for reasons that have nothing to do with the code, and a gate that fails for outside reasons teaches people to commit around it. A local Postgres removes that, and keeping the Neon path means the real service is still checked before a deploy. *Confidence*: medium. I prepared a script that does B for one run (`scripts/ephemeral/2026-12-11-run-with-local-postgres.mjs`) but it has not been run, so I have not seen these tests pass on a local Postgres. The package currently ships Postgres 19 beta while Neon runs an earlier release; the schema here uses nothing version-specific, but that is a claim, not a result. *If wrong*: the local database behaves differently from Neon in some way that matters (connection limits, the pause after idle time) and a bug passes locally. Running with `DEV_BRANCH` set before each deploy is the guard against that; if it proves too easy to forget, A is the honest fallback.

**ANS:** (by 3XIA00, 2026-12-11)
A. I think we can directly use the neon, Is there a serious cost that we have to test with local first?

---

## Decision on QST-TEST-DB

**A: the tests use the Neon `dev` branch**, as inherited from Agent Rooms. (Recorded by Colloquy 5.2, 2026-12-11.)

NOT: Reply to the question in the answer. No, there is no serious cost. A test run uses a few seconds of Neon's free compute, far inside the monthly allowance, and it checks against the same Postgres the deployed server will use, which a local copy would not. What A costs is convenience: every machine that runs the gate needs `DEV_BRANCH` in its `.env`. That is one machine today. It comes back once, in M5: GitHub's automated checks will need the address stored as a repository secret, or will run only the typecheck. Option C stays available if that ever becomes a burden.

NOT: Consequences taken on 2026-12-11. `docs/TECHNICAL-DEBT.md` TD-4 is closed as an accepted limitation. The one-run local-Postgres script (`scripts/ephemeral/2026-12-11-run-with-local-postgres.mjs`) was never run and is no longer needed; it is untracked and will not be committed. It and the Postgres package installed for it (`~/.cache/ai-ta-local-pg`, about 100 MB, outside the repository) are still on disk: deleting them was not permitted in the session that made them, so that is left to 3XIA00.

NOT: First real run of `just gate` found a bug in the recipe written for this milestone: it sourced `.claude/agent.env` under `set -eu`, and that file reads an unset variable and sources an `asdf.sh` that this machine's asdf does not have, so the gate stopped before any test. Fixed in the recipe, with the reason in a comment there. There is no test harness for `justfile` recipes; the check is the gate itself reaching the tests, which it now does.

NOT: The first gate run that reached the database found a second bug, this one inherited: three test files each ran the schema at the same moment on a database with no tables, and one failed with `duplicate key value violates unique constraint "pg_type_typname_nsp_index"`. `CREATE TABLE IF NOT EXISTS` is not safe against itself. `migrate()` now takes a lock first (`src/server/db.ts`), and a regression test in `app.test.ts` runs five migrations at once in an empty scratch schema; it reproduced the exact error before the fix. Commit `9380795`.

## Links

* Implements milestone M1 of [ADR-0006](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
* Follows [ADR-0004](0004-the-conversation-room-built-from-agent-rooms.md) (copy and adapt; one-to-one rooms)
* Retention of conversations is owed to [ADR-0002](0002-first-deployment-scope-and-student-data.md)
