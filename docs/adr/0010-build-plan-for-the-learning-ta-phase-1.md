<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Build plan for the learning TA, phase 1

- **Date**: 2026-12-11
- **Iteration**: 7
- **Status**: Accepted
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: Phase 1 is eight steps, L1 to L8, ending in a deployed page where someone creates a class from pasted notes and links, and the people in its room are taught by a TA that follows the `vibe-learn` method, draws diagrams, and remembers what each learner got wrong. No login in this phase: it runs on 3XIA00's key behind the start code. Decided: in a shared room a small model decides whether the TA replies, and a trial of up to 5 US dollars on 3XIA00's key chooses the default model.

---

## Originating Context

**Source**: [ADR-0009](0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md), accepted 2026-12-11. Its five answers set the order of work:

> A. core function is more important than add-ons like login

> We build A and B just like you said. But we keep C as a future plan so that students can have a private room if they do not want to see others or they want to make a study group with their friends.

**Agency Grant**: Partial, and I am stating how I read it. 3XIA00's answers choose what is built and in what order, so I start L1 and L2, which depend on neither open question. L3 waits for QST-WHO-TA-ANSWERS. Any call to the paid model waits for QST-MODEL-TRIAL.

This record replaces [ADR-0006](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md) as the plan.

---

## Explicitation

### What phase 1 is

When it is done, this works on a public address:

1. With the start code, you create a **class**: a name and, optionally, resources. A resource is text you paste (notes, a syllabus, a problem set) or a link to a public page or a public GitHub repository, which the server reads once and keeps as text.
2. You give the class link to others. Each opens it, types a name, and is in the class's **room** with everyone else and the TA.
3. The **TA** teaches the way the `vibe-learn` skill says: the answer first, few words, a model drawn as a diagram, the course's real terms, one small worked example; it draws the learner's own model when they explain something back; it quizzes when asked.
4. Diagrams appear in the conversation. Some can be paged through, one change at a time.
5. The class **remembers** each learner: what was explained to them, what they got wrong, and when they last recalled each idea. It uses that to pick up where they stopped and to bring old ideas back.

### The steps

| Step | What is built | Done when |
|---|---|---|
| **L1** | **The skill in English.** The three files of `vibe-learn` translated into `src/agent/vibe-learn/`, close to the original, with the MIT notice of the project it was adapted from. | The files are in the repository and `ATTRIBUTION.md` names their origin. 3XIA00 reads them and says it is the same teacher. |
| **L2** | **A class and its room.** Create a class (name, pasted-text resources) behind the start code; a class link; a room that holds several people. The repository-link form from ADR-0008 goes away: a GitHub repository becomes one kind of resource. Then link resources (a public page, a public repository). | Tests: a class is created with a pasted note; two people open its link and see each other's messages; a class with no resources works; an oversized resource and an unreadable link are refused with a reason. |
| **L3** | **The TA teaches from the class.** Its instructions are a short part about this page plus the translated skill. It is given the class's resources as quoted material, within a size budget. It follows the rule from QST-WHO-TA-ANSWERS. | Tests with a stand-in model: the resources reach the model inside the guard markers from ADR-0008; a class over the budget is refused at creation, not silently cut; the answering rule holds with one person and with two. |
| **L4** | **Static diagrams.** The TA writes a drawing (SVG) in a marked block. The page cleans it with an allow-list (drawing elements only) and shows it in the conversation, readable in light and dark. A broken drawing falls back to a plain note. | Tests: a drawing with a script, an event handler, a link out, an outside image, embedded HTML and a style that loads a file is shown with all of those removed; a correct drawing is shown; a broken one does not break the page. |
| **L5** | **Deployed, and the first real lessons on the deployed page.** (Changed on 2026-12-11, Iteration 4: deployment was L8.) The page on GitHub Pages, the server on Render, the database on Neon's main branch, with the start code, the owner's password and the daily limit in dollars set, and a plain statement of what is stored. Then the real model, on a real class made from 3XIA00's own notes, on the public address. The model was chosen in ADR-0011. | A class created on the public address by 3XIA00 and opened by one other person. 3XIA00 has had three lessons on a real topic there and says whether the diagrams teach. |
| **L6** | **Step-through diagrams.** One drawing whose parts are marked with the step they appear on; the page provides Back and Next and the arrow keys. | Tests: parts appear on their step and not before; it opens on step 1 and never plays by itself; the same cleaning as L4 applies. |
| **L7** | **Memory.** For each learner in a class: ideas explained, mistakes, when each idea was last recalled. The TA is given this learner's record. The class page says what is due for review. | Tests: a mistake made in one visit is in what the TA is told in the next; an idea recalled today is not offered again tomorrow, and is offered again after its interval. |
| **L8** | **What is left of deployment.** (Deployment itself moved to L5.) Automated checks on GitHub, link-preview tags and image, and a last look at the deployed page after L6 and L7 have reached it. | The checks run on every push. A link to the page shows a title and an image when pasted into a chat. |

L5 comes as early as it can. Whether a model outside Claude's app draws well enough to teach is the one thing in this plan nobody knows, so a cheap version of it (QST-MODEL-TRIAL) can run even before L2.

### After phase 1, in this order unless 3XIA00 changes it

1. **Login and class-owner keys** (ADR-0009, follow-up message): sign-in through Neon Auth; a class runs on its creator's model key, encrypted, never shown again, with a spending limit per class. With it: the key's owner sets a default model and a list of models learners may choose from (3XIA00, answer to QST-MODEL-TRIAL).
2. **PDF upload** (QST-FIRST-RESOURCES, option B).
3. **Private rooms and study groups** (3XIA00's answer to QST-WHAT-A-PAGE-ADDS).
4. **Slides, images and scanned pages** (QST-FIRST-RESOURCES, option C).
5. **Internet search**, as its own decision.
6. **Backlog**: interactive widgets (QST-HOW-IT-DRAWS, option C), "once the project is mature".

### What happens to what is built

- **Kept as it is**: the room, live messages, reload and reconnect, the start code, the owner switch, the reply limits, the guard that keeps other people's text apart from the TA's instructions (`src/agent/briefing.ts`), reading a public GitHub repository (`src/server/github.ts`), the tests and the gate.
- **Changed**: a conversation is no longer started from a repository link. `rooms.repo_owner`, `rooms.repo_name` and the `repo_snapshots` table become a class with resources. The advice/review `mode` goes. `src/agent/advice-instructions.md` is replaced by the translated skill.
- **Not built**: the rest of ADR-0008 (the "re-read my repository" button, the two owner switches). Re-reading returns later as "read this link again".

### Assumptions

- **One room per class in phase 1**, shared by everyone who opens the class link. The data model keeps class and room separate, so private rooms and study groups are an addition later, not a rebuild.
- **Identity is the browser's memory**, as now (a name typed once, remembered on that device). Memory (L7) is therefore per device until login. This is good enough to prove the idea and is replaced by login.
- **"A reasonable context window"** (3XIA00's words) in phase 1 means: all of a class's resources are given to the TA on every turn, up to a total of 60,000 characters per class, and the last 50 messages of the room (the present setting). A class that would go over is refused when the resource is added, with the sizes shown. Choosing the relevant parts of a larger class is later work and gets its own record.
- **Reading a link someone typed is a risk to the server**, because the address can point at the server's own network. The link reader refuses anything that is not a public `https` address, follows no redirect to a private one, and has a size and time limit. Until login it is also behind the start code.
- **The TA answers in the learner's language**; the skill's text is in English.

**Confirm**: 3XIA00, by answering the two questions or by objecting to an assumption.

### A doubt I am keeping in view

A shared room and this teaching method pull in different directions (ADR-0009, sixth doubt). With five people in one room, the TA's "what does this person's model look like?" has five answers, a quiz question is answered by whoever types first, and everyone sees everyone's mistakes. I expect the first real use with two people to show whether private rooms should move up the list. I am not proposing to change the order now.

---

## Questions

### QST-WHO-TA-ANSWERS: In a room with several people, which messages does the TA answer?
- Status: answered
- Why asking: Today the TA answers every message from a person. With several people in a room, people also talk to each other. Answering everything interrupts them and spends the key; answering too little makes the TA feel absent.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — everything**: The TA answers every message from anyone, as now.
- **B — alone-or-addressed**: When one person is in the room, the TA answers every message. When several are, it answers only messages that address it: the message starts with or mentions its name ("TA, why does..."), or is a reply to a question the TA asked that person.
- **C — always-addressed**: The TA answers only when addressed, even with one person in the room.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**B — alone-or-addressed.** *Rationale*: Studying alone is the common case and must not need a prefix on every message. In a group, a TA that answers a joke between two classmates with a diagram is noise, and each reply costs money on one person's key; the limit of 20 replies an hour for a room (ADR-0008) would be used up in minutes. The existing code already knows who is in a room and gives the TA each message as "Name: text", so this is a small rule. *Confidence*: medium-high: the rule is simple, but "a reply to a question the TA asked" needs a plain definition, and I would start with "the TA's last message was to this person". *If wrong*: people in groups forget to address the TA and think it is broken. That flips to A with a visible "the TA is listening to everything" switch in the room, and the page should say how to address the TA either way.

**ANS:** (by 3XIA00, 2026-12-11)
I think we should let model to decide reply or no-reply. Is this doable?

---

### QST-MODEL-TRIAL: May I spend a small amount on your key to see which model draws well enough?
- Status: answered
- Why asking: The TA today uses the smallest model at low effort with short replies, which will not draw a good diagram. Which model does, and at what cost per reply, can only be found by asking real models for real diagrams. That spends money on your OpenRouter key, so it is yours to allow. No paid call has been made by this project so far.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — small-trial-now**: I write a trial that asks two or three models (the current small one with more room, and one or two stronger ones) to teach the same three concepts with the translated skill, saves each answer and diagram to a folder that is not committed, and prints what each reply cost as reported by OpenRouter. About twelve calls. I stop if the reported total passes 2 US dollars. You look at the pictures and choose.
- **B — you-run-it**: I write the same trial and you run it yourself (`npm run trial:models`), so no paid call happens without you pressing the key.
- **C — no-trial**: Skip it. I set a stronger model and a larger reply limit by judgement, and we find out during L5.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — small-trial-now.** *Rationale*: This is the unknown the whole plan rests on (ADR-0009 QST-BUILD-ORDER, where teaching-first was chosen for this reason), and it can be answered in an afternoon for a small, bounded cost, before L2 to L4 are built around a guess. The trial reports real cost per reply, which I will not estimate from memory. *Confidence*: high that the trial is worth it; I hold no view yet on which model wins. *If wrong*: you would prefer no automatic spending at all, which is B, the same work with you starting it. Please set a spending limit on the key first in either case; that is the only real cap.

**ANS:** (by 3XIA00, 2026-12-11)
A. The key has 50 dollars, you can use at most 5 for this test. I think claude sonnect 5 or sonnect 5.5, or gpt 6 sol might be the right ones. But you can run tests to find out. Note: this is a trial to set the default model, the api key owner should be able to allow students to choose from a selected range of models.

---

## Decision

Decided by 3XIA00 on 2026-12-11. The plan above (L1 to L8, then the later list) stands, with two answers.

**1. The model decides whether the TA replies** (QST-WHO-TA-ANSWERS, 3XIA00's own option, not A, B or C). 3XIA00 asked whether this is doable. It is. How I will build it in L3, and why:

- **One person in the room: the TA always replies.** No decision is needed, so none is paid for.
- **Several people in the room: a small, cheap model is asked first.** It is given the last few messages and who wrote them, and nothing else: not the class's resources. It answers one word, reply or stay silent. Only on "reply" is the full, expensive call made, with the resources and the method.
- **Why two calls and not one.** The full call carries all of the class's resources (up to 60,000 characters) every time. Asking the full model "should you reply?" on every message of a group chat would pay for all of that just to hear "no". The small question costs a small fraction of that.
- **A message that names the TA always gets a reply**, without asking. People must be able to count on that.
- **When the small model fails or is unsure, the TA replies.** A TA that sometimes answers a remark not meant for it is a smaller fault than one that ignores a question.
- **Limits.** Staying silent does not count against the room's 20 replies an hour. The small questions get their own limit, so a busy room cannot run up cost through them.
- **What I cannot promise.** A model will sometimes judge wrong in both directions. The room will say so in one line ("the TA answers when it thinks a message is for it; start with its name to be sure").

**2. The model trial is allowed, up to 5 US dollars** (QST-MODEL-TRIAL = A), on a key that holds 50. 3XIA00's candidates: Claude Sonnet 5 or 5.5, and "gpt 6 sol"; I may add others. The trial's purpose is to choose the default model.

**A new requirement from that answer**, recorded here so it is not lost: "the api key owner should be able to allow students to choose from a selected range of models." So a class has a default model and a list of allowed models set by whoever pays, and a learner may choose within that list. It belongs with class-owner keys, after login. Until then there is one model, set by `AGENT_MODEL`.

---

## Open Follow-ups

- Is there a deadline for something to show? Not answered in ADR-0009; this plan assumes none.
- A short plain statement on the page of what is stored and who can read it, before anyone but 3XIA00 uses it (ADR-0009, follow-ups). It belongs in L8 at the latest.
- How long a class, its resources and its conversations are kept (TD-5).
- Materials made by someone else (a professor's slides): the page where resources are added says that a class shows them to whoever has the link.
- `README.md` is rewritten for the new purpose when L2 lands, since until then what works is still the ADR-0008 form.

---

## Action Items

- [x] 3XIA00: answer the two questions (2026-12-11)
- [x] 3XIA00: set a spending limit on the OpenRouter key. Not possible (2026-12-11): the key was provided by the professor for this project and 3XIA00 cannot set a limit on it. The server's own limits are therefore the only cap, and step L3 adds one counted in dollars (ADR-0011).
- [x] Colloquy 5.2: run the model trial within 5 dollars and report what each reply cost (2026-12-11: 15 calls, under 0.50 dollars; results and the choice of model are in [ADR-0011](0011-the-tas-default-model-from-the-first-model-trial.md))
- [x] Colloquy 5.2: L1, the skill in English (2026-12-11; waits for 3XIA00 to read it)
- [x] Colloquy 5.2: L2, a class and its room (2026-12-11: pasted text and GitHub repositories; public pages and changing a class later are still open, see TODO.md)
- [x] Colloquy 5.2: L3, the full method and when the TA answers (2026-12-11; see Iteration 3)
- [x] Colloquy 5.2: L4, drawings in the conversation (2026-12-11; [ADR-0013](0013-drawings-and-markdown-in-the-tas-messages-cleaned-by-an-allow-list-l4.md))
- [ ] Colloquy 5.2: L5 onward

---

## Validation

- [ ] 3XIA00: the five things under "What phase 1 is" are the product you want
- [ ] 3XIA00: the order after phase 1 is right, in particular login first

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: ADR-0009 accepted with all five questions answered
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: initial plan: eight steps, later order, assumptions, two questions
- Outcome: Draft

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered both questions in the file
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Decision written: the model decides whether the TA replies (how, and what it costs); the trial is allowed up to 5 dollars; a class's allowed list of models recorded as a later requirement
- Outcome: Accepted

### Iteration 3 (2026-12-11)
- Trigger: step L3 built; 3XIA00 offered their own "model decides" from Agent Rooms (its commit `40ede5e`, its ADR-0013) as a reference
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: How the two designs were combined, recorded here because it changes Decision 1 in three places.
  - **Taken from Agent Rooms**: the TA waits for a quiet moment before it answers (3 seconds without a new message, at most 15 after the first one waiting); the full model may answer `[no reply]`; each turn remembers which messages it has dealt with. The last one fixed a bug that was also here: a message sent while the TA was writing never got an answer.
  - **Kept from Decision 1**: in a room where more than one person has written, a small model is asked first. In Agent Rooms the one full call decides, which is right there: its prompt is small. Here every full call carries the method and the class's resources, so hearing "no" from the full model would cost 2 to 5 cents with the model 3XIA00 chose in ADR-0011, against a few hundredths of a cent for the small question.
  - **Changed from Decision 1**: "one person: the TA always replies" now has one exception, the `[no reply]` for a message that is clearly unfinished ("part 1 of 2"). Past the small model's own limit (60 questions an hour in a room), the TA says so once and answers only when named. "One person in the room" is read as: one person has written among the last 50 messages.
- Outcome: Accepted (unchanged)

### Iteration 4 (2026-12-11)
- Trigger: 3XIA00: "I want to make a bit change on the plan. I want to deploy to render at L5. Is this doable?"
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Deployment moves from L8 to L5, after static diagrams and before step-through diagrams and memory. It is doable: the code was written for this hosting from the start (the page takes the server's address at build time, the server runs with `npm start`, the database is created by the server when it starts). My reading, for 3XIA00 to correct: the three real lessons stay in L5 and happen on the deployed page; L8 keeps what is left (checks on GitHub, link preview).
  - What it gains: every later step reaches the public page by a push, and the real lessons are had on the real thing, where another person can join.
  - What it costs: from L5 on, a mistake is public when it is pushed. The gate before every commit matters more, and a change to the database must be safe for rows that already exist.
  - What must be true before the address is given to anyone: `START_CODE` and `ADMIN_TOKEN` set on Render; the daily limit in dollars set (the key cannot carry one, ADR-0011); a plain statement on the page of what is stored and who can read it (ADR-0009).
  - What needs 3XIA00 and cannot be done by me: creating the service on Render and entering its secrets; switching on GitHub Pages; saying yes to the first push of this repository's history to GitHub, which is public.
- Outcome: Accepted (unchanged)

### Iteration 5 (2026-12-11)
- Trigger: L4 done (ADR-0013). 3XIA00: "You may prepare and push so that I can deploy to render."
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: L5's files are in the repository, and the history is pushed for the first time.
  - `.github/workflows/pages.yml` publishes the page on every push to `main`. It stops with a message while the repository variable `SERVER_URL` is not set, because a page built without it fails with nothing but "can't connect". It runs the typecheck and not the tests (TD-4, step L8).
  - `render.yaml` holds the server's settings; the four secrets are typed into Render and never committed.
  - The page says what is stored, who can read it, that messages go to an AI service, and whom to ask for deletion (ADR-0009's condition for anyone but 3XIA00 using it). Deletion itself is done by hand in the database: there is no button.
  - Before the push, every commit was scanned for keys, database addresses, tokens and personal paths. Two lines matched a pattern and both are harmless: a made-up key in a test copied from Agent Rooms, and the template's own feedback address.
  - Doubt: the workflow and `render.yaml` have not run. The workflow is adapted from Agent Rooms', which 3XIA00 uses; `render.yaml` is written from Render's documented format and is new here.
  - Doubt: from now on a push to `main` publishes the page, and Render deploys the server, with nobody looking in between. The gate before every commit is the only check.
  - Later the same day: 3XIA00 deployed (the page is at `https://3xia00.github.io/AI-TA/`, the server on Render answers), and chose to write the start code into `FEEDBACK-REQUESTED.md` so that Prof. Lumbroso can try the site from that page ("I want to include the start code in the feedback-requested file"; then "start code is added, you may push now"). I said what it means before the push: the repository is public, so the start code is from then on known to whoever reads that file, and it stays in the git history. It is 3XIA00's code and 3XIA00's decision, and the one deliberate exception to "no secrets are committed". What still limits use: the TA's switch and the daily limit in dollars on the owner page. Changing `START_CODE` on Render ends the published code's use.
- Outcome: Accepted (unchanged)

### Iteration 6 (2026-12-11)
- Trigger: 3XIA00, after the attach-file change (ADR-0014) was deployed: "For the next step, I would like to allow admin and users to swich models. For admin: choose the pickable models, for user: choose a specific model for answer."
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: two things were added to phase 1 that the plan did not hold.
  - Attaching a text file to a message, copied from Agent Rooms at 3XIA00's request (ADR-0014).
  - Model choice. The plan had it after phase 1, with login, where "the key's owner" would be a class's creator. It comes now, with the one key the project has: the owner of the owner page chooses the list for the whole site (ADR-0015; both questions were answered and the change deployed the same day). When classes get their own keys, the list will have to move from the site to the class.
- Outcome: Accepted (unchanged)

### Iteration 7 (2026-12-11)
- Trigger: 3XIA00: "I want to make a file to guide people how to deploy their own version of this project. Will this cause any issue?" I named four things to settle first; 3XIA00: "Your respond makes very much sense, lets follow your idea."
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: step L5 (deployment) now also serves people who run their own copy.
  - **`DEPLOY.md` is the guide.** The README's settings table and deployment steps moved into it, so there is one place to keep current, and the README links to it. It states the cost and the three limits, says to put a spending limit on the model key and to choose one's own start code and owner password, and gives the two lines of SQL that delete a class.
  - **A copy names its own owner for deletion requests.** The statement of what is stored (ADR-0009) told people to ask on this repository's issues page, an address fixed in the code. A copy would have sent its learners to someone who does not hold their data. The address is now set when the page is built: the repository variable `CONTACT_URL` (an `https://` or `mailto:` address) if there is one; otherwise the issues page of the repository being deployed, if it has Issues switched on; otherwise none, and then the page says to ask whoever gave out the link, and the publishing run warns. For this project's own site nothing changes: the default is the address it showed before. Two parts of this are mine: the default, and a warning instead of a failed run when there is no address. A failed run would be stricter, but it would also have stopped this site's next publish until a variable was set.
  - **The licence** is not chosen. ADR-0016 sets out the choices and asks; the guide says so until it is answered.
  - Checked after the push of the same day: the publishing run with the new lines succeeded, and the published page names this repository's issues page, as it did before. Before the push: I built the page locally with and without an address: with one, the built page carries it, and in neither case does it carry this repository's address.
- Outcome: Accepted (unchanged)

---

## Links

- Follows: [ADR-0009 — the change of purpose](0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md)
- Replaces as the plan: [ADR-0006](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
- Builds on: [ADR-0003 — hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0007 — the base](0007-milestone-1-the-agent-rooms-base-what-was-kept-and-what-was-removed.md) · [ADR-0008 — start code, reading a repository, the briefing](0008-milestone-2-the-ta-reads-the-repository-and-answers-in-advice-mode.md)
- The skill: `vibe-learn` (3XIA00's, adapted from <https://github.com/Tasihi89/vibe-learning>, MIT)
