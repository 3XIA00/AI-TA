# TODO

The work list for AI-TA. Last updated 2026-12-11.

Decisions live in [`docs/adr/`](docs/adr/); this file only lists work. When an item is done, tick it and say where (a commit or a record). When a decision changes the list, change the list in the same commit.

> **The purpose has changed (ADR-0009, 2026-12-11):** AI-TA is no longer a TA that helps an instructor grade. It is a TA that helps people learn and review, built on the `vibe-learn` skill. The grading design is dropped. What gets built first is still being decided: until ADR-0009's four open questions are answered, the rest of milestone 2 is paused, and milestones 3 to 5 below describe the old purpose. This list is rewritten when the answers arrive.

## Waiting on 3XIA00

- [x] ADR-0009 QST-OLD-PURPOSE: what happens to the grading design? (A: dropped completely; the records are kept as history, 2026-12-11)
- [ ] Answer the four questions still open in **ADR-0009** (what the page adds over Claude; what can go into a class first; how the TA's pictures reach the learner; whether login and class-owner keys or teaching is built first), and say whether there is a deadline today.

- [x] Answer **ADR-0008 QST-OPEN-START**: with no login, who may start a conversation? (B: a start code; first answered A, revised the same day, 2026-12-11)
- [ ] Finish trying milestone 1 by hand. Done so far (2026-12-11): the page opens and a conversation starts. Still to confirm: send a message and see it appear, then reload the page and come back as the same person. (Last open item of M1.)
- [ ] Put `ADMIN_TOKEN` in `.env` (any long password), restart `npm run dev`, and turn the agent on at <http://localhost:5173/#/admin>. Until then every conversation says "The TA is resting".
- [ ] Optional now, required before the page is public: put `START_CODE=...` in `.env` (the code you will give Prof. Lumbroso) and restart `npm run dev`. The start form then asks for it.
- [ ] Check that the OpenRouter key has a spending limit set at OpenRouter (ADR-0003).
- [ ] Name one public repository of your own for the first real TA conversation (M2, step 5).
- [ ] Read the wording I put in `CLAUDE.md` and `README.md` about the project; it is your project's description.
- [ ] Ask Prof. Lumbroso: what Penn requires before enrolled students' work and words are stored or sent to a model; the course name and the due date (ADR-0002).
- [ ] Show Prof. Lumbroso the answers in ADR-0001 (the TA suggests, the instructor decides).
- [ ] Send Prof. Lumbroso [FEEDBACK-REQUESTED.md](FEEDBACK-REQUESTED.md) (potential, would he try it, where it is not free enough), then turn his answers into ADRs.
- [ ] Choose a licence for AI-TA's own code. The `LICENSE` file is the template's.
- [ ] Optional: delete the unused `scripts/ephemeral/2026-12-11-run-with-local-postgres.mjs` and the folder `~/.cache/ai-ta-local-pg` (about 100 MB).
- [ ] Optional: reload the VS Code window so answers are signed "3XIA00" instead of a placeholder.

## Milestone 1: the base (ADR-0007)

- [x] Copy Agent Rooms, unmodified, with attribution (`72d9a4c`)
- [x] Remove the outside-agent endpoint and room expiry; rename to AI-TA (`b72f4f6`)
- [x] `just gate` runs typecheck and tests, and is green: 29 tests (`00b8558`, `9380795`)
- [x] Fix: migrations colliding on an empty database, with a regression test (`9380795`)
- [ ] A person opens a conversation in a browser and exchanges messages (3XIA00, above)

## Milestone 2: the TA reads the repository, advice mode (ADR-0008)

- [x] Step 1: a conversation carries a repository link and a mode; start form; a link that is not a GitHub repository is refused before anything is stored (2026-12-11). Whether the repository exists and is public is checked in step 2, when the server first asks GitHub.
- [x] Step 2a: when a conversation starts, the server reads the newest commit and the README from GitHub and stores them; a private, missing or empty repository is refused with a reason; the page shows which commit was read (2026-12-11)
- [ ] Step 2b: the two switches (list of file names; decision records under `docs/adr/`), off by default, on the owner page
- [x] Step 3: the placeholder agent becomes the TA (closes TD-2); default advice instructions; a README that contains instructions is treated as material, not as orders (2026-12-11, tested with a stand-in model)
- [ ] When the model call fails, the TA says nothing and the student waits. Post one plain note instead ("I couldn't answer just now; try again in a moment").
- [ ] Step 4: "Re-read my repository"
- [ ] Step 5: one real conversation with the real model on 3XIA00's own repository
- [x] Start code (QST-OPEN-START = B): the start form asks for it, the server checks it; open when `START_CODE` is not set (2026-12-11)

## Milestone 3: review mode and the report (ADR-0006)

- [ ] Review mode; ending a conversation
- [ ] The report: summary and a suggested score per rubric item with its reason, in a fixed shape, written by a separate step
- [ ] The student sees the summary, can attach a response, and may choose to share the conversation (ADR-0006 QST-REPORT-CHECK = B)
- [ ] Test: the instructor's side never receives a conversation, except one its student chose to share
- [ ] Decide which model writes the report, from real transcripts
- [ ] Milestone record (ADR) when it starts

## Milestone 4: the settings page (ADR-0005)

- [ ] Rubric (default order: creativity and passion, understanding, effort; weights 40/35/25)
- [ ] The TA's instructions, fully editable, with "reset to default"
- [ ] The notice students read before a conversation, including how it counts and who can read what
- [ ] Milestone record (ADR) when it starts

## Milestone 5: deploy and demo (ADR-0006)

- [ ] Page on GitHub Pages, server on Render, database on Neon's main branch
- [ ] Automated checks on GitHub: `DEV_BRANCH` as a repository secret, or typecheck only (TD-4)
- [ ] `START_CODE` set on the deployed server, and a spending limit on the OpenRouter key, both before the page is public (ADR-0008)
- [ ] Link-preview tags and image for the page
- [ ] A demo script for Prof. Lumbroso
- [ ] Milestone record (ADR) when it starts

## After phase 1

- [ ] Login for everyone through Neon Auth; joining a conversation requires it (ADR-0003, ADR-0004)
- [ ] Courses, with per-assignment settings; whoever creates a course is its instructor (ADR-0003, ADR-0005)
- [ ] Each instructor pays for the model with their own key (ADR-0003)
- [ ] Upload as a second way to hand in work (ADR-0004)

## Before any real student uses this

- [ ] Approval from an instructor or the university (ADR-0002)
- [ ] A rule for how long conversations are kept, and a way to delete one (TD-5)
- [ ] A `GITHUB_TOKEN` on the server, so reading repositories is not limited to 60 an hour (ADR-0008)
- [ ] The student notice is true about who can technically read a conversation (ADR-0008)

## Housekeeping

- [x] Replace the template's README with AI-TA's own (TD-3)
- [ ] Report the `just safe-commit` bug to the template's repository (TD-1)
- [ ] `QUICK-START.md` and `CHANGELOG.md` are still the template's: remove them or write our own
- [ ] The database driver prints a warning about a future change to `sslmode=require`; adding `sslmode=verify-full` to the connection strings would silence it
- [ ] The `adrs4ai` tool connection (MCP) fails to start in Claude Code sessions; the command-line tool works
