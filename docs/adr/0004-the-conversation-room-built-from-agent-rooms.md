<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# The conversation room, built from Agent Rooms

- **Date**: 2026-12-11
- **Iteration**: 2
- **Status**: Accepted
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: The conversation is a private one-to-one chat between a student and the TA, built by copying and adapting Agent Rooms' code. The instructor never sees the conversation itself, only the report. The student's work is a link to a GitHub repository whose README the student is responsible for.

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
- Status: answered
- Why asking: You said to take Agent Rooms "as inspiration". Roughly 1,850 lines of its server, page and model-call code (not counting tests) do things this project needs unchanged: rooms and messages in Postgres, the live connection, reconnect and resume, the in-server agent's turn-taking and cost limits, the model call with its error handling. Starting from a copy and starting from a blank page are different first weeks.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — copy-and-adapt**: Copy the relevant Agent Rooms files and their tests into this repository as the starting point, then change them: add sign-in, tie rooms to a student and an assignment, replace the persona with the TA, remove the outside-agent endpoint and room expiry. Record in an ATTRIBUTION file what came from where.
- **B — fresh-same-shape**: Write everything new in this repository, with the same structure and the same lessons, using Agent Rooms only as something to read.
- **C — shared-package**: Pull the common room code out into a package that both projects depend on, so a fix in one reaches the other.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — copy-and-adapt.** *Rationale*: The code is yours, already tested against a real database (`src/server/app.test.ts`, `demo-agent.test.ts`) and already running on the same three hosts, and its design record explains why each part is the way it is. C ties two projects together that are about to diverge (accounts, reports). *Confidence*: 0.8 — because I read the source and the files map onto what is needed; I have not run its tests myself. *If wrong*: if this project is graded coursework whose rules require the code to be newly written for it, this flips to B. That is a rule I cannot see from here.

**ANS:** (by 3XIA00, 2026-12-11)
A. Just want to add some based on your idea. We only do 1v1 chats in this project, even professor cannot see the detailed conversation to reduce student's mental pressure. The room invitation will require a login

---

### QST-SUBMISSION: How does a student's work get in front of the TA?
- Status: answered
- Why asking: The TA can only ask good questions about a project it has read. Your ADR-0001 answer says an instructor can "link students' works". The free plans limit the choices: Render's free server loses its files whenever it sleeps, and the Neon database has 1 GB, so there is nowhere to keep uploaded project files.
- Need: pick a letter, and say who attaches the work — the instructor, the student, or either

Options:
- **A — repository-link**: The work is a link to a public GitHub repository. When the conversation starts, the server reads the README and a limited set of files from GitHub and gives them to the TA. Only the link is stored.
- **B — pasted-text**: A text box, up to a size limit, where a description of the project and its key parts are pasted. Stored in the database.
- **C — file-upload**: A zip or PDF is uploaded. Needs a file store that the chosen free plans do not provide.
- **D — link-plus-text**: A, with B as an optional addition (for a private repository, or for work that is not code).

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**D — link-plus-text, attached by the student, with the instructor able to attach or correct it.** *Rationale*: It stores almost nothing, so it fits the free plans checked in ADR-0003, and your default rubric (ADR-0001) is about a project with a "working core function", which suggests code. Having the student attach their own work avoids the instructor entering one link per student by hand. *Confidence*: 0.55 — because I am guessing at the kind of work from one phrase; ADR-0002 QST-FIRST-USE asks what the course's submissions actually are. *If wrong*: if the work is private repositories, reports or slides, this flips to B first, and to C only if someone accepts a paid file store.

**ANS:** (by 3XIA00, 2026-12-11)
A+C depends on how professor chooses. It is students' job to write a clear readme and we do not accept extra text box for additional submition. For early stage, only A to reduce storage issues.

---

## Decision

### Chosen

1. **Reuse** (QST-REUSE = A): copy the relevant Agent Rooms files and tests into this repository and adapt them, with an ATTRIBUTION file recording what came from where.
2. **One-to-one only** (added by 3XIA00 in the same answer): a room is one student and the TA. No group rooms.
3. **The instructor cannot see the conversation** (same answer): "even professor cannot see the detailed conversation to reduce student's mental pressure." The instructor receives the report (summary, suggested score) and nothing else. **This replaces my assumption above** that the instructor reads the transcript afterwards, and the "quotes from the transcript" in ADR-0001's option A.
4. **Joining needs a login** (same answer): "The room invitation will require a login." This arrives with the login phase (ADR-0003); phase 1 has none.
5. **The student's work** (QST-SUBMISSION = A now, A or C later): for the early stage, a link to a GitHub repository only. Later an instructor may choose between a repository link and a file upload. There is no extra text box: "It is students' job to write a clear readme."

**What decision 3 changes, and my doubt about it**: I think it is right for the aim of the project, and it is a stronger promise than I had proposed. It also removes the one check the design had. Under ADR-0001 the instructor decides the grade from the AI's summary and suggested score; if the instructor cannot read the conversation, nobody but the student can tell whether the summary is true to what was said. An AI summary can be wrong, and a wrong one would now reach the instructor uncontested. ADR-0006 asks how that is handled (QST-REPORT-CHECK); my proposal there is that the student sees the report and can respond to it.

Two smaller points follow from decision 3 and are recorded so they are not lost:
- "Cannot see" is a rule the application enforces. The conversation still has to be stored in the database while it is going on, and whoever runs the deployment can technically read the database. What students are told must say this honestly, and deleting the conversation once the report is final would make the promise much stronger. To be decided before enrolled students use it.
- Who attaches the repository link was asked and not answered. I will build it so the student does, since in phase 1 the person opening the conversation is the one who has the link.

### Consequences

- The report is the only thing that crosses from the student's side to the instructor's side, so its wording and accuracy matter more than in the original design.
- Phase 1 reads public repositories only. A private repository would need the student to grant access, which is left for later.
- The outside-agent endpoint, room expiry and the "keep forever" switch from Agent Rooms are not carried over.

---

## Open Follow-ups

- [ ] To ask when the room works: when does a conversation end? My current plan, unless told otherwise: the TA offers to wrap up once it has covered each rubric item, the student can continue or finish, and a hard limit on the number of TA replies caps the cost.
- [ ] Concern: Agent Rooms' agent reads the last 50 messages. A TA also has to hold the student's work and the rubric, so how much it reads at once needs its own check (Agent Rooms' ADR-0013 is working on the same problem).
- [ ] Concern: text fetched from a student's repository is input written by the student, the same as their chat messages. It can contain instructions aimed at the TA and must be treated as untrusted (ADR-0005 QST-PROMPT-CONTROL).
- [ ] Unverified: whether Render's free plan drops idle live connections after about five minutes. Reports on Render's forum say so; Render's documentation does not. Agent Rooms has a probe script for this (`scripts/ephemeral/2026-11-24-ws-idle-probe.mjs`) whose result I have not read.

---

## Action Items

- [x] Answer the two questions - Owner: 3XIA00 (done 2026-12-11)
- [x] Plan the build in milestones - Owner: Colloquy 5.2 (done 2026-12-11, ADR-0006)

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

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered both questions and added three decisions (one-to-one only, instructor cannot see the conversation, joining needs a login)
- Contributors: 3XIA00 (answers), Colloquy 5.2 (claude-fable-5-2; Decision section)
- Changes: Decision filled; my earlier assumption that the instructor reads the transcript is overturned; the resulting gap (nobody checks the summary) carried to ADR-0006 as a question; bylines corrected to 3XIA00
- Outcome: Draft → Accepted

---

## Links

- Related ADRs: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0003 — Stack and hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0005 — The instructor settings page](0005-the-instructor-settings-page.md) · [ADR-0006 — Phase 1 build plan](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
- Related code: Agent Rooms, `my-first-ai-harness` at commit `c59c435` — `src/server/rooms.ts`, `src/server/app.ts`, `src/server/demo-agent.ts`, `src/agent/llm.ts`, `src/client/App.tsx`, `src/shared/protocol.ts`; its ADR-0004, ADR-0008, ADR-0009, ADR-0013
