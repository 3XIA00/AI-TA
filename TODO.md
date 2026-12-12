# TODO

The work list for AI-TA. Last updated 2026-12-11.

Decisions live in [`docs/adr/`](docs/adr/); this file only lists work. When an item is done, tick it and say where (a commit or a record). When a decision changes the list, change the list in the same commit.

> **The purpose changed on 2026-12-11 (ADR-0009).** AI-TA is a TA that helps people learn and review, built on the `vibe-learn` skill, in classes anyone can create. The grading design is dropped. The plan is [ADR-0010](docs/adr/0010-build-plan-for-the-learning-ta-phase-1.md): eight steps, L1 to L8.

## Waiting on 3XIA00

- [x] Answer the two questions in **ADR-0010** (2026-12-11: in a shared room the model decides whether the TA replies; the model trial may spend up to 5 US dollars)
- [x] **Choose the TA's default model** (2026-12-11: Claude Sonnet 5.5, ADR-0011).
- [x] Say whether 2 US dollars a day is the right spending limit for the TA (2026-12-11: 5, in `.env`; the limit is now also a setting on the owner page, which is where to change it once the server is on Render).
- [x] Have one real conversation with the TA (2026-12-11: done; it led to ADR-0012).
- [ ] Compare the owner page's "spent today" with OpenRouter's dashboard, now that the TA has made real calls.
- [ ] Look at the TA's drawings: open `scripts/ephemeral/out/2026-12-11-drawing-check/preview-light.html` (and `preview-dark.html`), or restart `npm run dev` and ask for a picture in a room. Do they teach? (ADR-0013)
- [ ] Links in the TA's text can be clicked (they open in a new tab). Keep that, or show them as plain text? (ADR-0013, the point I am least sure of)
- [x] Is one idea per reply, with the next one offered, what you meant by splitting? (2026-12-11: yes, "it fits my expectation"; ADR-0012. Checked with the real model for 0.48 of the 2 dollars allowed.)
- [ ] If the new rule in `src/agent/vibe-learn/SKILL.md` reads the way you would say it, carry it into your original skill (the Chinese wording I suggested is in my message of 2026-12-11).
- [x] Set a spending limit on the OpenRouter key. Not possible (2026-12-11): the key is the professor's, for this project. The server's own limits are the only cap; L3 adds one in dollars.
- [x] Say whether there is a deadline for something to show (2026-12-11: none today).
- [ ] Check one reading in ADR-0009's Decision: I took your answer on resources to mean phase 1 has pasted text and links only, and PDF upload comes after.
- [ ] Read the English translation of the skill when L1 lands, and say whether it is the same teacher.
- [ ] Put `ADMIN_TOKEN` in `.env` (any long password), restart `npm run dev`, and turn the TA on at <http://localhost:5173/#/admin>. Until then every conversation says "The TA is resting".
- [ ] Optional now, required before the page is public: put `START_CODE=...` in `.env` and restart `npm run dev`.
- [ ] Read the wording I put in `CLAUDE.md` and `README.md` about the project; it is your project's description.
- [x] Decide whether [FEEDBACK-REQUESTED.md](FEEDBACK-REQUESTED.md) still goes to Prof. Lumbroso; it was written for the grading purpose. (2026-12-11: it stays; 3XIA00 asked for it to be brought up to date, and it now asks the same three questions about the learning TA.)
- [x] **Answer the two questions in ADR-0015** (2026-12-11: each person's own choice for now; try the five untried models first, with at most 5 dollars. Done for 1.10 to 1.70 dollars.)
- [x] On the deployed owner page, tick the models to offer. (2026-12-11, 3XIA00: "The model selection UI is correct, but I havent tested every model manually yet.")
- [ ] Ask each offered model one question in a room on the deployed site, when you have a moment. Every model on the list answered through the check script; not every one has answered through a room.
- [ ] Not possible for us: comparing the OpenRouter dashboard with what the server counted. The key is Prof. Lumbroso's, so only he can see the dashboard (3XIA00, 2026-12-11). What we cannot confirm without it: whether the three Gemini 4 Carbon calls that ran out of time were billed (the check cost 1.10 dollars counted, at most 1.70), and whether the server's "spent today" matches what is really charged. If you want, ask him for the key's total since 2026-12-11; the server's own records can be added up to compare.
- [ ] The byline of your two answers in ADR-0015 reads "(by ⟦HUMAN-NAME⟧)", which looks like a placeholder the answering tool did not fill. I left it as you saved it.
- [ ] Attach a file in a room and ask the TA about it. Is 30,000 tokens of reading per reply the right ceiling? (ADR-0014; Agent Rooms uses 60,000 on a model twenty times cheaper.)
- [ ] Read the rewritten [FEEDBACK-REQUESTED.md](FEEDBACK-REQUESTED.md) before it goes to Prof. Lumbroso: it speaks in your name, and I wrote its opening from what you said when the purpose changed (ADR-0009).
- [x] **Answer the three questions in [ADR-0016](docs/adr/0016-a-licence-for-ai-tas-own-code.md)** (2026-12-11: Apache-2.0; the work is yours alone to license; the copyright line carries your real name with "(3XIA00)". Added the same day: `NOTICE`, the README's "Licence" section, `DEPLOY.md`, `ATTRIBUTION.md`, `package.json`.)
- [x] The licence covers the English `vibe-learn` skill in `src/agent/vibe-learn/` too. (2026-12-11, 3XIA00: "I think we can cover the vibe-learn skill." What that means is in ADR-0016.)
- [x] One new question in [ADR-0016](docs/adr/0016-a-licence-for-ai-tas-own-code.md): `CITATION.cff` and `.zenodo.json` came with the template and still described the template, so GitHub's "Cite this repository" button on AI-TA's page cited the template under its author's name. (2026-12-11: you answered "remove both"; removed. Not pushed yet.)
- [x] Read [DEPLOY.md](DEPLOY.md), the guide for people who deploy their own copy, against what you remember of doing it. (2026-12-11, 3XIA00: "Deployment guide looks good to me." Still not followed from start to end by a second person.)
- [ ] Optional: set the repository variable `CONTACT_URL` on GitHub (an `https://` or `mailto:` address) if deletion requests should go somewhere other than this repository's issues page. Without it nothing changes for this site.
- [ ] Optional: delete the unused `scripts/ephemeral/2026-12-11-run-with-local-postgres.mjs` and the folder `~/.cache/ai-ta-local-pg` (about 100 MB).
- [ ] Optional: reload the VS Code window so answers are signed "3XIA00" instead of a placeholder.

## Phase 1: the learning TA (ADR-0010)

### L1: the skill in English
- [x] Translate `vibe-learn` (`SKILL.md`, `drawing.md`, `retell-and-quiz.md`) into `src/agent/vibe-learn/`, with the MIT notice of the project it was adapted from and an entry in `ATTRIBUTION.md` (2026-12-11; 3XIA00 still to read it)

### L2: a class and its room
- [x] Create a class behind the start code: a name and pasted-text resources; the link to its room (2026-12-11)
- [x] One room per class that holds several people; opening the link asks for a name and joins it (2026-12-11)
- [x] The repository-link form from ADR-0008 goes away; `rooms.repo_*` and `repo_snapshots` become a class with resources (2026-12-11; the old columns stay unused in existing databases, TD-6)
- [x] A public GitHub repository as a resource: its README, read once (2026-12-11)
- [ ] A public web page as a resource (refuse private addresses; size and time limits; turn the page into text)
- [ ] Add, replace or remove a resource after the class is created (who may: anyone with the start code, until login)
- [x] A class is refused a resource that would take it over 60,000 characters, with the sizes shown (2026-12-11)
- [x] A person in a room can attach a `.txt` or `.md` file to a message, taken from Agent Rooms with its multi-line message box; the TA reads the room by size, 30,000 tokens (2026-12-11, ADR-0014)
- [ ] Not done for attached files: an answer of the real model to a file has not been read, and the message box has not been looked at in a browser on this page
- [ ] Later, if files fall out of what the TA reads too soon: a running summary of what fell out (Agent Rooms has one), or a way to add a file to the class's resources

### L3: the TA teaches from the class
- [x] Instructions: a part about this page (`src/agent/page-instructions.md`), then the translated skill as it is (`src/agent/instructions.ts`) (2026-12-11)
- [x] The class's resources reach the model as quoted material, inside the guard markers (2026-12-11, with L2)
- [x] In a shared room a small model decides whether the TA replies; alone, the TA always replies; a message that names the TA always gets a reply; the page says how (2026-12-11; closes TD-7)
- [x] The TA waits for a quiet moment, may decline with `[no reply]`, and no longer loses a message sent while it was writing (2026-12-11; from 3XIA00's work in Agent Rooms, its ADR-0013)
- [x] When the model call fails, one plain note instead of silence; a different note when trying again will not help (2026-12-11)
- [x] A limit in dollars a day (default 2, `DAILY_DOLLARS`), counted by the server from what each call cost and kept in the database; the owner page shows it (2026-12-11, ADR-0011)
- [x] The default model is Claude Sonnet 5.5, 3XIA00's choice after the trial; Haiku 5.5 makes the small decision (2026-12-11, ADR-0011)
- [x] One real conversation with the full method, read by 3XIA00 (2026-12-11: one question taught well; three at once compressed, see ADR-0012)
- [x] Several questions at once are answered in parts, at the learner's pace: a rule in the skill; the page shows `**bold**` in the TA's messages; the "wording may differ" remark once per room (2026-12-11, ADR-0012; not yet tried with the real model)

### L4: static diagrams
- [x] The TA writes a drawing (SVG) in a marked block; the page cleans it with an allow-list and shows it, in light and dark (2026-12-11, ADR-0013; the TA's text is now Markdown as well)
- [x] Tests that a drawing cannot run code, load anything from outside, or break the page (2026-12-11)
- [x] Live check, allowed up to 1 US dollar: eight real answers, four with a drawing, looked at in light and dark (2026-12-11: 0.28 dollars; ADR-0013)
- [ ] Not checked: a drawing with Chinese text in it, and a phone-width screen

### L5: deployed, and the first real lessons there (deployment moved here from L8 on 2026-12-11, ADR-0010 Iteration 4)
- [x] Model trial, allowed up to 5 US dollars: the same three concepts taught by several models, pictures saved, cost per reply printed (2026-12-11: five models, 15 calls, under 0.50 dollars; ADR-0011)
- [x] A workflow that builds the page and publishes it on GitHub Pages, with the Render address built in; a `render.yaml` for the server (2026-12-11: `.github/workflows/pages.yml`, `render.yaml`; the steps are in the README under "Deploy it". The workflow ran and published the page the same day; whether Render used `render.yaml` or a service made by hand, I do not know.)
- [x] A short plain statement on the page of what is stored, who can read it and how to have it deleted (2026-12-11: on the first screen and on the "type a name" screen; ADR-0009)
- [x] A guide for people who deploy their own copy: `DEPLOY.md`, with the settings table and the steps moved there from the README (2026-12-11, ADR-0010 Iteration 7). Followed once, by 3XIA00, before it was a file of its own; not yet by a second person.
- [x] A copy of the site names its own owner for deletion requests: the address is set when the page is built (`CONTACT_URL`), no longer fixed to this repository (2026-12-11; regression tests in `src/client/App.test.tsx`). The workflow's part of this ran on the push of the same day: the run succeeded and the published page names this repository's issues page, as before.
- [ ] Drop the unused columns and table from before classes, if the production database has them (TD-6). Harmless if left: nothing reads them.
- [x] 3XIA00: say yes to the first push of this repository's history to GitHub (2026-12-11: "You may prepare and push so that I can deploy to render." The whole history was scanned for keys, database addresses and tokens before the push: none.)
- [x] 3XIA00: the steps in the README under "Deploy it": the server on Render, GitHub Pages switched on, the `SERVER_URL` variable (2026-12-11: done. Checked from outside: the page at <https://3xia00.github.io/AI-TA/> loads, the server's health address answers, a start code is required, and the server refuses a page from another address.)
- [ ] 3XIA00: on the deployed owner page (`#/admin`), set the daily limit in dollars and switch the TA on when you want it to answer. When I looked on 2026-12-11 the TA was off there. I cannot check the owner page itself: it needs the password.
- [ ] A class created on the public address by 3XIA00 and opened by one other person
- [ ] Three real lessons by 3XIA00 on the deployed page, on a class made from their own notes (the model was chosen in ADR-0011)

### L6: step-through diagrams
- [ ] One drawing with parts marked by step; Back, Next and arrow keys from the page; opens on step 1

### L7: memory
- [ ] Per learner per class: ideas explained, mistakes, when each idea was last recalled; given to the TA
- [ ] The class page says what is due for review

### L8: what is left of deployment
- [ ] Automated checks on GitHub: `DEV_BRANCH` as a repository secret, or typecheck only (TD-4)
- [ ] Link-preview tags and image for the page

## After phase 1, in this order (ADR-0010)

- [ ] Login through Neon Auth; a class runs on its creator's model key (encrypted, never shown again, a spending limit per class)
- [x] The owner chooses which models may be used and which is the default, on the owner page (2026-12-11, ADR-0015: brought forward into phase 1 by 3XIA00, with the one key the project has; deployed the same day)
- [x] A person chooses a model from that list in the room, for the answers to their own messages; each answer names its model (2026-12-11, ADR-0015; 3XIA00: "A for now")
- [ ] With login, 3XIA00's structure from ADR-0015: the professor owns the class (key, models, system prompts, resources); students on the class's email list log in and bind the class token; a student creates a room that belongs to the class and chooses the model for the whole room; classmates they share it with can talk but cannot change the model
- [x] The five models the trial left out answered its three questions and were read; Gemini 4 Carbon never answered in time and is off the list; the list says what was found for each of the nine (2026-12-11, ADR-0015)
- [x] A call that runs out of time is counted by the daily limit at the most it can have cost; before, it was counted as free (2026-12-11, found by the check; regression tests in `src/agent/llm.test.ts`)
- [x] The picker and the owner's table, looked at in a browser on the deployed site (2026-12-11, by 3XIA00: "The model selection UI is correct"). Not every offered model has answered in a room there yet.
- [ ] Settings per model (TD-8): every model gets the same 8,000 tokens to write and 120 seconds. Gemini 4 Neon was cut off in one answer of three, Gemini 4 Hydrogen wrote up to 8,500 in the trial, and Gemini 4 Carbon needs more than 120 seconds
- [ ] In a table in the TA's answer, a long word in fixed-width type breaks in the middle (`10.1.2.1` / `28/25`); seen in Gemini 4 Neon's answer
- [ ] PDF upload
- [ ] Private rooms and study groups
- [ ] Slides, images and scanned pages
- [ ] Internet search (its own decision)
- [ ] A rule for how long classes and conversations are kept, and a way to delete one (TD-5)
- [ ] A `GITHUB_TOKEN` on the server, so reading repositories is not limited to 60 an hour (ADR-0008)

## Backlog

- [ ] Interactive widgets the learner can drag ("once the project is mature", ADR-0009 QST-HOW-IT-DRAWS)
- [ ] Choosing the relevant parts of a class too large to give to the TA whole (ADR-0010, assumptions)

## Built before the change of purpose

Milestone 1, the base (ADR-0007): done, gate green. One item was never confirmed by hand: send a message in a browser, reload, and come back as the same person.

Milestone 2 (ADR-0008), steps 1, 2a and 3 and the start code: done on 2026-12-11 (`27c8cbf`, `a51f2fd`, `aa2715b`). The rest of milestone 2 (the two owner switches, "re-read my repository", a paid trial conversation) and milestones 3 to 5 of ADR-0006 are not built and are replaced by the plan above.

## Housekeeping

- [x] Replace the template's README with AI-TA's own (TD-3)
- [ ] Report the `just safe-commit` bug to the template's repository (TD-1)
- [ ] `QUICK-START.md` and `CHANGELOG.md` are still the template's: remove them or write our own
- [ ] The database driver prints a warning about a future change to `sslmode=require`; adding `sslmode=verify-full` to the connection strings would silence it
- [ ] The `adrs4ai` tool connection (MCP) fails to start in Claude Code sessions; the command-line tool works
- [ ] Copy `vibe-learn` into the WSL home's `.claude/skills` if Claude Code sessions in WSL should have it too (ADR-0009)
