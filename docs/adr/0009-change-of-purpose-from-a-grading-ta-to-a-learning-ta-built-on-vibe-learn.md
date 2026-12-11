<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Change of purpose: from a grading TA to a learning TA built on vibe-learn

- **Date**: 2026-12-11
- **Iteration**: 1
- **Status**: Draft
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: 3XIA00 wants to change what AI-TA is: not a TA that helps an instructor grade, but a TA that helps a student learn and review, teaching the way 3XIA00's own `vibe-learn` skill teaches (build a model in the learner's head, draw it, work a small example, quiz on request). Anyone can create a "class" and optionally give it resources. I think it is the better project and most of what is built carries over. Four questions decide what gets built first; the hardest part is drawing, not teaching. **Nothing in the code, the README or the earlier records changes until these are answered. The rest of milestone 2 is paused.**

---

## Originating Context

**Source**: Conversation — 3XIA00, 2026-12-11, after talking with Prof. Lumbroso:

> the purpose of having a thinkathon today for me as a student to work on a new project is to do something I am interested in. Not building something for anyone else. Because building for someone else means I am trying to fit other people's requirement and expectation while this thinkathon is for us to build something we actually want. So I want to change the core idea of this project from a TA grading, to a TA helps students to review course content or even content not covered in class. [...] there should be a skill called vibe-learning [...] I want to combine that skill with the AI-TA. Generally speaking, everyone can create a "class", they can optionally add class resourses as a starting point(or just start with empty). The TA can see the resourses,search internet etc. and use the vibe-learning skill to teach students with a reasonable context window and graphs to help students clearly understand. What do you think about this idea?

**Agency Grant**: None. 3XIA00 asked for my opinion. This record gives it and asks what I need to know before building.

---

## Explicitation

### What I found

- The skill exists. Its name is **`vibe-learn`** (not `vibe-learning`), in the Claude skills folder of 3XIA00's Windows user profile (`.claude\skills\vibe-learn`): `SKILL.md` and two reference files, `drawing.md` and `retell-and-quiz.md`, about 17,000 characters in all, written in Chinese.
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

### Assumptions

- **The name AI-TA stays.** It fits the new purpose better than the old one.
- **The start code stays** (ADR-0008 QST-OPEN-START = B). It now guards who can create a class and spend the model key.
- **One learner, one conversation at a time** stays. A class can have many conversations.
- **The skill's text is translated to English** for this project, kept as close to the original as a translation allows, with its attribution. It goes where the TA's instructions are now (`src/agent/`). The TA still answers in the learner's language, as the skill says.
- **Internet search comes after the first working version**, as its own decision.
- **A stronger model is needed for explanations.** I will propose one with measured cost per reply once there is a real diagram to measure, instead of guessing now.

**Confirm**: 3XIA00.

---

## Questions

### QST-OLD-PURPOSE: What happens to the grading design?
- Status: unanswered
- Why asking: Eight records describe a TA whose conversations end in a suggested score for an instructor. If that is gone, the records should say so plainly, and review mode, the report and the rubric page leave the plan. If it might come back as one feature among others, the data model should leave room for it.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — drop-it**: AI-TA is a learning tool. The grading records (ADR-0001, ADR-0002, ADR-0005, and milestones 3 and 4 of ADR-0006) are marked superseded by this one. Nothing is kept "just in case".
- **B — park-it**: Learning comes first. Grading stays in the records as a possible later feature and is not built.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — drop-it.** *Rationale*: Your professor's point was that this is the project you want, and a design that keeps one foot in the old purpose keeps its constraints too: an instructor role, a data-approval question, a notice about how the conversation counts. A learner who knows nothing they say will ever be scored can afford to be wrong out loud, which is what the skill's "explain it back to me" depends on. The old records stay in the repository as history either way. *Confidence*: high. *If wrong*: you later want a graded review after all. Then it is a new decision, made by someone who has watched the learning tool being used, and it would be better for that.

**ANS:**
[Fill this in]

---

### QST-WHAT-A-PAGE-ADDS: You already have this teacher in Claude. What is the page for?
- Status: unanswered
- Why asking: This decides the first thing I build and what a "class" is. See the first doubt above.
- Need: pick one or more letters (or override — an answer in any shape is complete)

Options:
- **A — a-class-others-can-open**: The point is sharing. You set up a class with its materials, give classmates the link and the code, and each of them learns from the same TA without having Claude or the skill. Each learner's conversations are their own.
- **B — a-class-that-remembers**: The point is memory. A class keeps, for each learner, what was explained, what they got wrong, and when they last recalled each idea, and uses it: it picks up where you stopped and brings old ideas back for review at spaced intervals.
- **C — my-own-study-page**: The point is having it your way: your page, your skill, your materials, for you. Sharing and memory can come later or never.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A and B, built in that order: A's shape first, then B.** *Rationale*: A is what you described ("everyone can create a class") and it is nearly what exists: a class is a room that holds materials and can have many conversations. B is what makes it worth using instead of Claude, including for you, and it is what the skill's own research section says matters most. B needs to know who a learner is across visits; without login that is the same browser-memory the page already uses, which is good enough to prove the idea. C alone I would argue against: it is the most work for the least difference from what you have today. *Confidence*: medium. This is about what you want, and you are the one who knows. *If wrong*: we build sharing and you find you only ever use it alone. Then little is lost, because a shared class with one learner is a personal study page.

**ANS:**
[Fill this in]

---

### QST-FIRST-RESOURCES: What can be put into a class at first?
- Status: unanswered
- Why asking: "Resources" ranges from a paragraph of pasted notes to a folder of lecture slides. Each kind is separate work, and the server has no disk of its own.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — text-and-links**: Pasted text or Markdown (notes, a syllabus, a problem set), and links to public pages and public GitHub repositories, which the server reads once and keeps as text. No file upload.
- **B — plus-PDF-upload**: A, and uploading PDF files (most lecture slides can be exported as PDF). The text is taken out and kept; the file itself is not.
- **C — everything**: B, and slides, images and scanned pages, which need the model to look at pictures.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A first, then B as the next step.** *Rationale*: A uses what is already built (the server reads a public repository and keeps a dated copy) and gets you to a first real lesson fastest, which is where we find out whether the drawing works. B is where most real course material lives, so it should not wait long, but it brings size limits, storage and a choice about what to do when a slide is mostly pictures. *Confidence*: medium-high on the order; low on how well text taken out of slides will teach, which I can only learn by trying your real slides. *If wrong*: your materials are all PDFs and A gives you nothing to test with. Then pasting the text of one lecture by hand is a workable stopgap for a first trial, and B moves up.

**A note that is not a question**: for materials made by someone else (a professor's slides), a class that others can open republishes them to those people. For a first version among classmates who already have the slides, I think that is fine and is yours to judge. It should be said on the page where resources are added.

**ANS:**
[Fill this in]

---

### QST-HOW-IT-DRAWS: How do the TA's pictures reach the learner?
- Status: unanswered
- Why asking: The skill's method depends on pictures. This is the part that does not exist at all yet, and the part with a safety side (second doubt above).
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — static-diagrams**: The TA writes SVG. The page cleans it (drawing elements only: no scripts, no links out, no outside images) and shows it in the conversation. Covers "a relation between two or three things", comparisons and before/after.
- **B — plus-step-through**: A, and diagrams you page through: one picture, with each part marked with the step it appears on, and Next/Back buttons that the page provides. The model still writes only a drawing, never code.
- **C — plus-interactive-widgets**: B, and small interactive pieces the model writes as HTML and script ("drag the learning rate and watch"), shown in a locked frame that cannot reach the page, the conversation, or the network.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A, then B. C only after both work and only if you miss it.** *Rationale*: A and B never run anything the model wrote; they only display a drawing that has been cleaned, so the safety argument is short and testable. B gives the "teacher at the whiteboard" effect the skill cares most about, and it works by the page revealing parts of one drawing, which is exactly how the skill's own reference says to build it. C is the only option where model-written code runs in the learner's browser. It can be made safe with a locked frame, but it is the most work and the most to get wrong, for the one presentation form in the skill's table that is used least. *Confidence*: high on the order. Medium on whether a model reliably produces drawings that follow the skill's rules (text that fits, nothing overlapping) without Claude's app helping; that needs trying with a real model, early. *If wrong*: static diagrams turn out too weak to teach with. We will know within the first few real lessons, and B is already next.

**ANS:**
[Fill this in]

---

## Decision

Not yet decided. Waiting for the four answers.

---

## Open Follow-ups

- **Is there a deadline today?** "Thinkathon today" suggests something to show by the end of it. If so, tell me when, and the first slice shrinks to: create a class with pasted notes, ask about one concept, get an answer with one diagram.
- Which model explains and draws, with measured cost per reply.
- Internet search: whether, and with what limits.
- How long a class and its conversations are kept (TD-5 still applies).
- Making `vibe-learn` available to Claude Code sessions inside WSL (copying it into the WSL home directory's `.claude/skills`), which is separate from using it in this project.

---

## Action Items

- [ ] 3XIA00: answer the four questions
- [ ] 3XIA00: say whether there is a deadline today
- [ ] Colloquy 5.2: after the answers: mark the superseded records, rewrite the plan (a new build-plan record), update `README.md` and `TODO.md`, translate the skill with attribution
- [x] Colloquy 5.2: pause the rest of milestone 2 (re-read button, the two switches) until this is decided

---

## Validation

- [ ] 3XIA00: the summary of the skill under "What the skill asks" matches how you use it
- [ ] 3XIA00: the four doubts are fair, or tell me which one is wrong

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's message proposing the change of purpose and asking for my opinion
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: initial draft: what was found, opinion, four doubts, four questions
- Outcome: Draft

---

## Links

- Would supersede in whole or part: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0005](0005-the-instructor-settings-page.md) · milestones 3 and 4 of [ADR-0006](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
- Carries over: [ADR-0003 — hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0007 — the base](0007-milestone-1-the-agent-rooms-base-what-was-kept-and-what-was-removed.md) · [ADR-0008 — start code, reading a repository, the briefing](0008-milestone-2-the-ta-reads-the-repository-and-answers-in-advice-mode.md)
- Related code: `src/agent/briefing.ts`, `src/agent/advice-instructions.md`, `src/server/github.ts`, `src/server/ta.ts`
- The skill: `vibe-learn` (3XIA00's, adapted from <https://github.com/Tasihi89/vibe-learning>, MIT)
