<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Change of purpose: from a grading TA to a learning TA built on vibe-learn

- **Date**: 2026-12-11
- **Iteration**: 4
- **Status**: Accepted
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: 3XIA00 wants to change what AI-TA is: not a TA that helps an instructor grade, but a TA that helps a student learn and review, teaching the way 3XIA00's own `vibe-learn` skill teaches (build a model in the learner's head, draw it, work a small example, quiz on request). Anyone can create a "class" and optionally give it resources. I think it is the better project and most of what is built carries over. Rooms may hold several people, and with login each class would run on its creator's model key. **Decided: the grading design is dropped completely; its records are kept as history and marked superseded.** All five questions are answered: a class others can open, then memory; pasted text and links first; static then step-through diagrams; teaching before login. The plan is ADR-0010.

---

## Originating Context

**Source**: Conversation — 3XIA00, 2026-12-11, after talking with Prof. Lumbroso:

> the purpose of having a thinkathon today for me as a student to work on a new project is to do something I am interested in. Not building something for anyone else. Because building for someone else means I am trying to fit other people's requirement and expectation while this thinkathon is for us to build something we actually want. So I want to change the core idea of this project from a TA grading, to a TA helps students to review course content or even content not covered in class. [...] there should be a skill called vibe-learning [...] I want to combine that skill with the AI-TA. Generally speaking, everyone can create a "class", they can optionally add class resourses as a starting point(or just start with empty). The TA can see the resourses,search internet etc. and use the vibe-learning skill to teach students with a reasonable context window and graphs to help students clearly understand. What do you think about this idea?

Added a few minutes later, while this record was being written:

> Also the room no longer need 1v1 now, we can do multiple people in one room. But login is required because students should be using their professor's token not mine.

**Agency Grant**: None. 3XIA00 asked for my opinion. This record gives it and asks what I need to know before building.

---

## Explicitation

### What I found

- The skill exists. Its name is **`vibe-learn`** (not `vibe-learning`), in the Claude skills folder of 3XIA00's Windows user profile (`.claude\skills\vibe-learn`): `SKILL.md` and two reference files, `drawing.md` and `retell-and-quiz.md`, about 6,600 characters in all (17,000 bytes), written in Chinese.
- It is **not loaded in this session**. Claude Code running inside WSL reads the skills folder of the WSL home directory, which does not have it. "Deployed for every Claude agent" is true for agents started on the Windows side.
- It says it is adapted from [Vibe Learning](https://github.com/Tasihi89/vibe-learning) by Tasihi89, MIT licence (I checked: the repository exists and its licence file is MIT, copyright 2026 Tasihi89). Using it here means keeping that notice, and a fourth entry in `ATTRIBUTION.md`.

### What the skill asks of whoever teaches with it

In my words, so we agree on what "use the skill" means:

1. Answer in the first sentence; four or five sentences of text at most; the rest is a picture.
2. Build a **model**: the fewest things, how they connect, the one rule behind them. Draw it.
3. Real terms from the learner's own course, each with a plain-language gloss; one small example worked by hand.
4. Choose the form by content: a static diagram, a step-by-step diagram you page through, an interactive widget for "what happens if this changes", a table, a formula read aloud, a chart.
5. When the learner explains it back, draw *their* model next to the corrected one.
6. Quiz only when asked, and then make the learner answer first.
7. Say so when unsure; where the course's wording differs, the course wins.

### My opinion

**I think you should do it.** Three reasons.

- **It removes the problems I was least able to solve.** The grading design needed approval before any real student's words were stored (ADR-0002), needed an instructor to trust an AI's suggested score, and had to defend against a README that argues for its own grade (ADR-0008). A study tool has none of those. A wrong explanation is bad, but nobody's grade depends on it, and the person it could mislead is the person who chose to use it.
- **Most of what exists carries over.** The room, the start code, reading a repository, the briefing that keeps a student's material apart from the TA's instructions, the reply caps, the owner switch, the tests and the hosting plan are all still needed. What is dropped is mostly unbuilt: review mode, the report, the rubric page.
- **The teaching method is already written and you already use it.** That is the part projects like this usually get wrong.

**And four doubts**, which are why the questions below exist.

- **What does a web page add over the skill inside Claude?** You already have this teacher in every Claude conversation, with Claude's own drawing tools. A rebuild of the same thing in your own page is a lot of work for no gain. I see two things a page could add that a chat cannot. One: a **class someone else can open** with the materials already in it, without having Claude or the skill. Two: **memory across days**. The skill's own reference says the best-supported way to learn is to recall, spaced over time, and a chat forgets you when it ends. A class that remembers what you were taught, what you got wrong and when you last recalled it can say "you last explained backpropagation nine days ago; explain it to me again." That would be the thing I would build this for. Which of these you want changes the first week of work.
- **Drawing is the hard part, and it is a safety question.** In Claude, the diagrams appear because Claude's app knows how to show them. In our page, the model writes SVG or HTML as text and our page has to show it. Showing model-written HTML inside our own page means running whatever the model wrote, and the model will have read class resources and (if you want search) web pages that can contain instructions. That needs a locked-down frame and a cleaning step, and tests that prove a diagram cannot run code against the page. It is very doable. It is also the real engineering in this project, more than the teaching.
- **The current model and limits will not draw well.** The TA today is the smallest model at low effort, capped at 1,000 tokens a reply. A good diagram alone is longer than that. Teaching with pictures needs a stronger model and several times the output, so each reply costs noticeably more, on your key. That makes the start code more important, not less.
- **"Resources" and "search the internet" are each a project.** Course materials are mostly slides and PDFs, which need uploading, reading and storing, on a server with no disk of its own. They usually belong to the professor who made them, so putting them in a class that others can open is a different act from studying them yourself. Search means the TA runs tools in a loop, which adds cost and one more way for outside text to steer it. Neither is a reason not to do it. Both are reasons to choose an order.

**Three more, from the follow-up message** (several people in a room; login, so that students use their professor's key).

- **Holding other people's model keys is the most sensitive thing this project would do.** A key is money. If each class runs on its creator's key, the server stores those keys. They have to be encrypted in the database with a secret that is not in the database, never sent to any page (not even back to the person who entered it), never written to a log, and each class needs its own spending limit so that one busy room cannot drain its owner. A leaked database must not be a leaked set of keys. This is ordinary, known work, but it is the first thing here where a mistake costs someone else real money, and the repository is public.
- **The method is built for one learner's head.** The skill's first step is "what does *this* person's model look like right now, and where is it wrong?" In a room of five, the TA is teaching five different wrong models at once. A shared room is good for some things (one person asks, everyone sees the picture; the TA quizzes the group). "Explain it back to me" and remembering what each person got wrong are individual. I do not think this is a reason against shared rooms. It is a reason for a room to be shareable rather than always shared: studying alone is a room with one person in it.
- **"A professor's token" brings a second kind of person back.** The reason for this change was to build what you want and not to fit someone else's requirements. I would keep it that way by not having a professor role at all: **whoever creates a class brings the key for it.** That can be a professor for a course or a student for a study group, and the tool does not need to know which. It is also what ADR-0003 already decided ("any signed-in person who creates a course is its instructor").

### Assumptions

- **The name AI-TA stays.** It fits the new purpose better than the old one.
- **Login is part of the design** (3XIA00, follow-up message), through Neon Auth as ADR-0003 decided, signing in through the server as in `my-first-instrument`. It gives each learner an identity that lasts across visits and devices, which memory (QST-WHAT-A-PAGE-ADDS, option B) needs anyway.
- **A class runs on its creator's model key**, stored as described above. There is no separate "professor" role.
- **The start code stays until login exists** (ADR-0008 QST-OPEN-START = B). While it does, everything runs on 3XIA00's key, as now.
- **A class has rooms, and a room can hold several people.** The room code inherited from Agent Rooms already allows this; ADR-0004's "one-to-one only" was a rule for graded conversations and goes with them. The TA already sees each message as "Name: text", so it can answer people by name.
- **The skill's text is translated to English** for this project, kept as close to the original as a translation allows, with its attribution. It goes where the TA's instructions are now (`src/agent/`). The TA still answers in the learner's language, as the skill says.
- **Internet search comes after the first working version**, as its own decision.
- **A stronger model is needed for explanations.** I will propose one with measured cost per reply once there is a real diagram to measure, instead of guessing now.

**Confirm**: 3XIA00.

---

## Questions

### QST-OLD-PURPOSE: What happens to the grading design?
- Status: answered
- Why asking: Eight records describe a TA whose conversations end in a suggested score for an instructor. If that is gone, the records should say so plainly, and review mode, the report and the rubric page leave the plan. If it might come back as one feature among others, the data model should leave room for it.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — drop-it**: AI-TA is a learning tool. The grading records (ADR-0001, ADR-0002, ADR-0005, and milestones 3 and 4 of ADR-0006) are marked superseded by this one. Nothing is kept "just in case".
- **B — park-it**: Learning comes first. Grading stays in the records as a possible later feature and is not built.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — drop-it.** *Rationale*: Your professor's point was that this is the project you want, and a design that keeps one foot in the old purpose keeps its constraints too: an instructor role, a data-approval question, a notice about how the conversation counts. A learner who knows nothing they say will ever be scored can afford to be wrong out loud, which is what the skill's "explain it back to me" depends on. The old records stay in the repository as history either way. *Confidence*: high. *If wrong*: you later want a graded review after all. Then it is a new decision, made by someone who has watched the learning tool being used, and it would be better for that.

**ANS:** (by 3XIA00, 2026-12-11)
A. completely drop it. But we can keep the adrs to show what changed my mind

---

### QST-WHAT-A-PAGE-ADDS: You already have this teacher in Claude. What is the page for?
- Status: answered
- Why asking: This decides the first thing I build and what a "class" is. See the first doubt above.
- Need: pick one or more letters (or override — an answer in any shape is complete)

Options:
- **A — a-class-others-can-open**: The point is sharing. Someone sets up a class with its materials and invites people, and each of them learns from the same TA without having Claude or the skill, alone or together in a room.
- **B — a-class-that-remembers**: The point is memory. A class keeps, for each learner, what was explained, what they got wrong, and when they last recalled each idea, and uses it: it picks up where you stopped and brings old ideas back for review at spaced intervals.
- **C — my-own-study-page**: The point is having it your way: your page, your skill, your materials, for you. Sharing and memory can come later or never.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A and B, built in that order: A's shape first, then B.** *Rationale*: A is what you described ("everyone can create a class") and it is nearly what exists: a class is a room that holds materials and can have many conversations. B is what makes it worth using instead of Claude, including for you, and it is what the skill's own research section says matters most. B needs to know who a learner is across visits; without login that is the same browser-memory the page already uses, which is good enough to prove the idea. C alone I would argue against: it is the most work for the least difference from what you have today. *Confidence*: medium. This is about what you want, and you are the one who knows. *If wrong*: we build sharing and you find you only ever use it alone. Then little is lost, because a shared class with one learner is a personal study page.

**ANS:** (by 3XIA00, 2026-12-11)
We build A and B just like you said. But we keep C as a future plan so that students can have a private room if they do not want to see others or they want to make a study group with their friends.

---

### QST-FIRST-RESOURCES: What can be put into a class at first?
- Status: answered
- Why asking: "Resources" ranges from a paragraph of pasted notes to a folder of lecture slides. Each kind is separate work, and the server has no disk of its own.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — text-and-links**: Pasted text or Markdown (notes, a syllabus, a problem set), and links to public pages and public GitHub repositories, which the server reads once and keeps as text. No file upload.
- **B — plus-PDF-upload**: A, and uploading PDF files (most lecture slides can be exported as PDF). The text is taken out and kept; the file itself is not.
- **C — everything**: B, and slides, images and scanned pages, which need the model to look at pictures.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A first, then B as the next step.** *Rationale*: A uses what is already built (the server reads a public repository and keeps a dated copy) and gets you to a first real lesson fastest, which is where we find out whether the drawing works. B is where most real course material lives, so it should not wait long, but it brings size limits, storage and a choice about what to do when a slide is mostly pictures. *Confidence*: medium-high on the order; low on how well text taken out of slides will teach, which I can only learn by trying your real slides. *If wrong*: your materials are all PDFs and A gives you nothing to test with. Then pasting the text of one lecture by hand is a workable stopgap for a first trial, and B moves up.

**A note that is not a question**: for materials made by someone else (a professor's slides), a class that others can open republishes them to those people. For a first version among classmates who already have the slides, I think that is fine and is yours to judge. It should be said on the page where resources are added.

**ANS:** (by 3XIA00, 2026-12-11)
We follow A - B - C. So for phase 1(working project) only A, B and C for later phases

---

### QST-HOW-IT-DRAWS: How do the TA's pictures reach the learner?
- Status: answered
- Why asking: The skill's method depends on pictures. This is the part that does not exist at all yet, and the part with a safety side (second doubt above).
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — static-diagrams**: The TA writes SVG. The page cleans it (drawing elements only: no scripts, no links out, no outside images) and shows it in the conversation. Covers "a relation between two or three things", comparisons and before/after.
- **B — plus-step-through**: A, and diagrams you page through: one picture, with each part marked with the step it appears on, and Next/Back buttons that the page provides. The model still writes only a drawing, never code.
- **C — plus-interactive-widgets**: B, and small interactive pieces the model writes as HTML and script ("drag the learning rate and watch"), shown in a locked frame that cannot reach the page, the conversation, or the network.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A, then B. C only after both work and only if you miss it.** *Rationale*: A and B never run anything the model wrote; they only display a drawing that has been cleaned, so the safety argument is short and testable. B gives the "teacher at the whiteboard" effect the skill cares most about, and it works by the page revealing parts of one drawing, which is exactly how the skill's own reference says to build it. C is the only option where model-written code runs in the learner's browser. It can be made safe with a locked frame, but it is the most work and the most to get wrong, for the one presentation form in the skill's table that is used least. *Confidence*: high on the order. Medium on whether a model reliably produces drawings that follow the skill's rules (text that fits, nothing overlapping) without Claude's app helping; that needs trying with a real model, early. *If wrong*: static diagrams turn out too weak to teach with. We will know within the first few real lessons, and B is already next.

**ANS:** (by 3XIA00, 2026-12-11)
A, then B.C can be written down in the backlog of TODO(we will look at this once the project is mature)

---

### QST-BUILD-ORDER: Login and class-owner keys, or teaching with pictures: which is built first?
- Status: answered
- Why asking: Both are needed for the tool you describe, and each is days of work. Login and stored keys are what let other people's classes run on other people's money. Teaching with pictures is what makes a class worth opening. The order decides what you can show first, and which risk we meet first.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — teaching-first**: First: a class with resources, the translated skill, and diagrams in the conversation, on your key behind the start code, for you and people you give the code to. Then: login, and each class on its creator's key.
- **B — login-first**: First: sign-in, classes owned by the person who created them, their key stored and limited. Then: resources, the skill and diagrams.
- **C — both-thin**: Sign-in only (no stored keys yet, still your key behind the start code), then teaching, then owner keys.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — teaching-first.** *Rationale*: Login is known work: you built it in `my-first-instrument` and ADR-0003 records how it has to be done here. Whether a model, outside Claude's app, can draw diagrams that follow the skill's rules well enough to teach is not known, and the whole project rests on it. I would rather find that out in the first days than after building accounts around it. A also keeps the start code doing its job, so nobody's key but yours is at risk while the uncertain part is tried. *Confidence*: medium-high. *If wrong*: you want classmates or a professor using their own key soon, and A delays that by the length of the teaching work. C is the middle path if identity matters early (for per-learner memory) but stored keys can wait.

**ANS:** (by 3XIA00, 2026-12-11)
A. core function is more important than add-ons like login

---

## Decision

Decided by 3XIA00 on 2026-12-11, all five questions answered.

1. **AI-TA is a learning tool. The grading design is dropped completely** (QST-OLD-PURPOSE = A). The grading records stay in the repository, unchanged apart from their status line, as the history of what the project was and what changed 3XIA00's mind: ADR-0001, ADR-0002 and ADR-0005 are marked superseded by this record. ADR-0004 and ADR-0006 are superseded in part; the new build plan (ADR-0010) replaces ADR-0006.
2. **The page is for a class others can open, and for memory** (QST-WHAT-A-PAGE-ADDS = A and B, in that order). 3XIA00 keeps a third thing for later, in their own words: a private room for a student who does not want to see the others, and study groups among friends. So in the first phase a class has one shared room.
3. **Resources: pasted text and links first; PDF upload, then slides and images, in later phases** (QST-FIRST-RESOURCES).
4. **Pictures: static diagrams, then step-through diagrams. Interactive widgets go to the backlog** until the project is mature (QST-HOW-IT-DRAWS = A, then B).
5. **Teaching is built before login** (QST-BUILD-ORDER = A): "core function is more important than add-ons like login". Until login exists, everything runs on 3XIA00's key behind the start code. Login and class-owner keys follow.

**How I read one answer, to be corrected if wrong.** The answer to QST-FIRST-RESOURCES is "for phase 1(working project) only A, B and C for later phases". I read it as: phase 1 has A only; B and C come later. The other reading (phase 1 has A and B; only C is later) differs by one milestone, PDF upload. The plan puts PDF upload first among the later work, so the cost of a wrong reading is small.

The assumptions listed above stand as written, since no answer contradicted them. The plan that follows from these answers is [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md).

---

## Open Follow-ups

- **Is there a deadline today?** "Thinkathon today" suggests something to show by the end of it. If so, tell me when, and the first slice shrinks to: create a class with pasted notes, ask about one concept, get an answer with one diagram.
- Which model explains and draws, with measured cost per reply.
- Internet search: whether, and with what limits.
- How long a class and its conversations are kept (TD-5 still applies).
- **Other people's words are still stored.** ADR-0002's rule (only 3XIA00's own work until someone approves) was written for graded student work and goes with it. A learning tool with login still keeps what each learner types, and their email address. Before anyone but 3XIA00 signs in, the page needs a short plain statement of what is kept, who can read it and how to have it deleted. No approval is needed to study, but people should be told.
- Making `vibe-learn` available to Claude Code sessions inside WSL (copying it into the WSL home directory's `.claude/skills`), which is separate from using it in this project.

---

## Action Items

- [x] 3XIA00: answer the five questions (2026-12-11)
- [ ] 3XIA00: say whether there is a deadline today (not answered; the plan assumes none)
- [x] Colloquy 5.2: mark ADR-0001, ADR-0002 and ADR-0005 superseded (2026-12-11)
- [x] Colloquy 5.2: write the new plan (ADR-0010) and update `README.md`, `TODO.md` and `CLAUDE.md` (2026-12-11)
- [x] Colloquy 5.2: translate the skill with attribution (ADR-0010 step L1, 2026-12-11)
- [x] Colloquy 5.2: pause the rest of milestone 2 (re-read button, the two switches) until this is decided

---

## Validation

- [ ] 3XIA00: the summary of the skill under "What the skill asks" matches how you use it
- [ ] 3XIA00: the seven doubts are fair, or tell me which are wrong

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's message proposing the change of purpose and asking for my opinion
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: initial draft: what was found, opinion, four doubts, four questions
- Outcome: Draft

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00's follow-up message: rooms may hold several people; login is required so that students use their professor's key
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: follow-up quoted in Originating Context; three more doubts (stored keys, a method built for one learner, no professor role); assumptions revised (login, a class runs on its creator's key, rooms hold several people); QST-BUILD-ORDER added
- Outcome: Draft, five questions open

### Iteration 3 (2026-12-11)
- Trigger: 3XIA00 answered QST-OLD-PURPOSE in the file: "A. completely drop it. But we can keep the adrs to show what changed my mind"
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Decision section records the part that is decided; ADR-0001, ADR-0002 and ADR-0005 marked superseded (content untouched); follow-up added on telling learners what is stored
- Outcome: Draft, four questions open

### Iteration 4 (2026-12-11)
- Trigger: 3XIA00 answered the remaining four questions in the file
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Decision written; my reading of the QST-FIRST-RESOURCES answer stated; action items updated; plan handed to ADR-0010
- Outcome: Accepted

---

## Links

- Would supersede in whole or part: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0005](0005-the-instructor-settings-page.md) · the one-to-one rule and the report in ADR-0004 · the "no login in phase 1" part of ADR-0003 and ADR-0006 · milestones 3 and 4 of [ADR-0006](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
- Carries over: [ADR-0003 — hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0007 — the base](0007-milestone-1-the-agent-rooms-base-what-was-kept-and-what-was-removed.md) · [ADR-0008 — start code, reading a repository, the briefing](0008-milestone-2-the-ta-reads-the-repository-and-answers-in-advice-mode.md)
- Related code: `src/agent/briefing.ts`, `src/agent/advice-instructions.md`, `src/server/github.ts`, `src/server/ta.ts`
- The skill: `vibe-learn` (3XIA00's, adapted from <https://github.com/Tasihi89/vibe-learning>, MIT)
