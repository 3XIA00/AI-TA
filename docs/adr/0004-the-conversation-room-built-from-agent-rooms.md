<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# The conversation room, built from Agent Rooms

- **Date**: 2026-12-11
- **Iteration**: 1
- **Status**: Draft
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: The student–TA conversation is a chat room modelled on 3XIA00's Agent Rooms, with the TA running inside the server; undecided are whether its code is copied or only imitated, and how a student's work gets in front of the TA.

---

## Originating Context

**Source**: Human dump — 3XIA00's message of 2026-12-11 (quoted in full in [ADR-0003](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md)). The part this ADR takes:

> Conversation room can take my agent rooms as inspiration: D:\CIS MSE\7000\my-first-ai-harness. You can visit https://3xia00.github.io/my-first-ai-harness/#/r/2gMB6I9aWhdglxQ1XqDblg and try it with claude in chrome.

**What I did with it**: I read the Agent Rooms source and its design record at commit `c59c435`. I did not open the live room: this session has no browser tools, so nothing below comes from trying it.

**Agency Grant**: "take as inspiration" — I read that as free to propose how much to borrow, which is why QST-REUSE asks.

---

## Explicitation

**What Agent Rooms is** (from its README and source): a page on GitHub Pages talks over a live connection to a server on Render, which stores rooms and messages in Neon. A room is a secret link; visitors type a name. An AI agent inside the server (its "demo agent") answers people in the room, one reply at a time, under cost limits. The page reconnects by itself after a drop and resumes as the same person.

**What carries over to an AI-TA room, and what changes**:

| Agent Rooms | AI-TA |
|---|---|
| Room = a secret link, anyone with it can join | Room = one student's conversation about one assignment; only that signed-in student can speak in it |
| Visitor picks any display name | Name comes from the account (ADR-0003 QST-WHO-SIGNS-IN) |
| In-server agent with a fixed friendly persona | In-server TA whose instructions and rubric come from the instructor's settings (ADR-0005), and who has the student's work in front of it |
| Conversation never ends | Conversation ends, and a report is written: summary, suggested score, feedback (ADR-0001) |
| Rooms deleted after 30 idle days | Conversations are course records; kept until the instructor removes them |
| Other people's agents can join from outside (MCP endpoint) | Not needed; left out |
| Owner page with on/off switch, behind one password | Instructor settings page behind login (ADR-0005) |
| Live connection, reconnect and resume, wake-up message for the sleeping server | Same, unchanged |
| Cost limits per room per hour and per day | Same idea, per course |

**Assumptions**:

- One room holds one student and the TA. The instructor reads the transcript and report afterwards and is not in the room live. Team projects (several students in one room) are not built first, but the tables allow more than one participant, as Agent Rooms' do.
- Typed text only; no voice.

**Confirm**: 3XIA00 — especially the one-student-per-room assumption, if the course's projects are done in teams.

---

## Questions

*How to answer: replace `[Fill this in]` under a question. A letter is enough; a sentence, a mix of two options, or "none of these" is just as complete.*

### QST-REUSE: Copy Agent Rooms' code into this project, or only follow its design?
- Status: unanswered
- Why asking: You said to take Agent Rooms "as inspiration". Roughly 1,850 lines of its server, page and model-call code (not counting tests) do things this project needs unchanged: rooms and messages in Postgres, the live connection, reconnect and resume, the in-server agent's turn-taking and cost limits, the model call with its error handling. Starting from a copy and starting from a blank page are different first weeks.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — copy-and-adapt**: Copy the relevant Agent Rooms files and their tests into this repository as the starting point, then change them: add sign-in, tie rooms to a student and an assignment, replace the persona with the TA, remove the outside-agent endpoint and room expiry. Record in an ATTRIBUTION file what came from where.
- **B — fresh-same-shape**: Write everything new in this repository, with the same structure and the same lessons, using Agent Rooms only as something to read.
- **C — shared-package**: Pull the common room code out into a package that both projects depend on, so a fix in one reaches the other.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — copy-and-adapt.** *Rationale*: The code is yours, already tested against a real database (`src/server/app.test.ts`, `demo-agent.test.ts`) and already running on the same three hosts, and its design record explains why each part is the way it is. C ties two projects together that are about to diverge (accounts, reports). *Confidence*: 0.8 — because I read the source and the files map onto what is needed; I have not run its tests myself. *If wrong*: if this project is graded coursework whose rules require the code to be newly written for it, this flips to B. That is a rule I cannot see from here.

**ANS:** (by 3XIA00)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

### QST-SUBMISSION: How does a student's work get in front of the TA?
- Status: unanswered
- Why asking: The TA can only ask good questions about a project it has read. Your ADR-0001 answer says an instructor can "link students' works". The free plans limit the choices: Render's free server loses its files whenever it sleeps, and the Neon database has 1 GB, so there is nowhere to keep uploaded project files.
- Need: pick a letter, and say who attaches the work — the instructor, the student, or either

Options:
- **A — repository-link**: The work is a link to a public GitHub repository. When the conversation starts, the server reads the README and a limited set of files from GitHub and gives them to the TA. Only the link is stored.
- **B — pasted-text**: A text box, up to a size limit, where a description of the project and its key parts are pasted. Stored in the database.
- **C — file-upload**: A zip or PDF is uploaded. Needs a file store that the chosen free plans do not provide.
- **D — link-plus-text**: A, with B as an optional addition (for a private repository, or for work that is not code).

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**D — link-plus-text, attached by the student, with the instructor able to attach or correct it.** *Rationale*: It stores almost nothing, so it fits the free plans checked in ADR-0003, and your default rubric (ADR-0001) is about a project with a "working core function", which suggests code. Having the student attach their own work avoids the instructor entering one link per student by hand. *Confidence*: 0.55 — because I am guessing at the kind of work from one phrase; ADR-0002 QST-FIRST-USE asks what the course's submissions actually are. *If wrong*: if the work is private repositories, reports or slides, this flips to B first, and to C only if someone accepts a paid file store.

**ANS:** (by 3XIA00)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

## Decision

### Chosen so far

The conversation is a typed chat room modelled on Agent Rooms, with the TA running inside the server (3XIA00, 2026-12-11). How much code is reused and how work is attached wait on the two answers above.

---

## Open Follow-ups

- [ ] To ask when the room works: when does a conversation end? My current plan, unless told otherwise: the TA offers to wrap up once it has covered each rubric item, the student can continue or finish, and a hard limit on the number of TA replies caps the cost.
- [ ] Concern: Agent Rooms' agent reads the last 50 messages. A TA also has to hold the student's work and the rubric, so how much it reads at once needs its own check (Agent Rooms' ADR-0013 is working on the same problem).
- [ ] Concern: text fetched from a student's repository is input written by the student, the same as their chat messages. It can contain instructions aimed at the TA and must be treated as untrusted (ADR-0005 QST-PROMPT-CONTROL).
- [ ] Unverified: whether Render's free plan drops idle live connections after about five minutes. Reports on Render's forum say so; Render's documentation does not. Agent Rooms has a probe script for this (`scripts/ephemeral/2026-11-24-ws-idle-probe.mjs`) whose result I have not read.

---

## Action Items

- [ ] Answer the two questions - Owner: 3XIA00
- [ ] Plan the build in milestones once ADR-0003 and this ADR are answered (sign-in first, if ADR-0003 QST-AUTH-CROSS-SITE = A) - Owner: Colloquy 5.2

---

## Validation

- [ ] 3XIA00: the carries-over table describes Agent Rooms correctly
- [ ] 3XIA00: one student per room is right for the first course

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's message pointing at Agent Rooms
- Contributors: 3XIA00 (direction), Colloquy 5.2 (claude-fable-5-2; reading of the source, questions)
- Changes: initial draft
- Outcome: Draft

---

## Links

- Related ADRs: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0003 — Stack and hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0005 — The instructor settings page](0005-the-instructor-settings-page.md)
- Related code: Agent Rooms, `my-first-ai-harness` at commit `c59c435` — `src/server/rooms.ts`, `src/server/app.ts`, `src/server/demo-agent.ts`, `src/agent/llm.ts`, `src/client/App.tsx`, `src/shared/protocol.ts`; its ADR-0004, ADR-0008, ADR-0009, ADR-0013
