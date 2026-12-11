<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Phase 1 build plan: a working AI-TA room without login

- **Date**: 2026-12-11
- **Iteration**: 2
- **Status**: Superseded by [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md) on 2026-12-11 (the purpose changed, ADR-0009; milestones 1 and 2 were built and carry over)
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: Phase 1 is five milestones ending in something 3XIA00 can show Prof. Lumbroso: paste a repository link, talk with the TA in advice or review mode, get a report, and change the rubric and instructions on a settings page, with no accounts. The student sees the report's summary, can respond, and can choose to share the conversation; the TA reads the README, with the file list and decision records as switches the instructor turns on.

---

## Originating Context

**Source**: Prior ADR answers — 3XIA00's answers of 2026-12-11 in ADR-0003, ADR-0004 and ADR-0005. The sentence that sets the scope, from ADR-0003 QST-AUTH-CROSS-SITE:

> For phase 1 we dont do login yet, we just build a workable project.

and the reason for a date, from ADR-0003 QST-MODEL-COST:

> A for now so that I can present to professor but B for future.

**Agency Grant**: None stated for the build itself. I am proposing the plan; I start building when 3XIA00 says go and the two things under "What I need" exist.

---

## Explicitation

**What phase 1 is**: the smallest thing that shows the whole idea working, used only by 3XIA00 on 3XIA00's own projects (ADR-0002).

**What a person can do at the end of phase 1**:

1. Open the page, paste a link to a public GitHub repository, choose *advice* or *review*, and read the notice.
2. Talk with the TA, which has read the project and asks about it.
3. In *review*, finish the conversation and receive feedback; a report (summary, suggested score for each rubric item with its reason) is produced for the instructor.
4. As the owner, open a password-protected settings page and change the rubric, the TA's instructions and the notice.

**What phase 1 leaves out** (each is decided, only not built yet): sign-in, courses, invitations, instructors' own model keys, file upload, private repositories.

**Assumptions**:

- Without accounts, a conversation is reached by a secret link, as an Agent Rooms room is. The report is reached from the owner's settings page, and through a link shown to the student.
- The model is called through OpenRouter with 3XIA00's key, as in Agent Rooms, starting with the same model. Which model writes the best report is tested in milestone 3.
- A conversation ends when the student finishes it; the TA offers to wrap up once it has covered each rubric item; a hard limit on TA replies caps the cost. (Stated as my plan in ADR-0004's follow-ups and not contested.)

**Confirm**: 3XIA00.

---

## The plan

| # | Milestone | What gets built | Done when |
|---|---|---|---|
| M1 | **The base** | Fix the repository's line endings and pin the Node version (see below). Copy Agent Rooms' server, page, shared types and tests; remove the outside-agent endpoint, room expiry and the ADR dashboard tool; write ATTRIBUTION. Wire typecheck + tests into `just gate` and into CLAUDE.md's verification gate. | The gate is green here, and locally a person can open a conversation and exchange messages (no TA yet). |
| M2 | **The TA reads the project** | Opening a conversation takes a repository link and a mode. The server fetches the project's material from GitHub (what exactly: QST-TA-READS), limited in size. The in-server TA, adapted from Agent Rooms' demo agent, answers using the default instructions, the rubric and that material. Advice mode. Cost caps. | Talking with it about one of 3XIA00's own repositories, its questions show it has read the project. |
| M3 | **Review and report** | Review mode; ending a conversation; the report, produced by a separate step with a fixed shape checked by the server (ADR-0005); the student's view afterwards; the instructor's view, which shows the report and never the conversation (ADR-0004). Whatever QST-REPORT-CHECK decides. | A review conversation ends in a report that the settings page lists, and no screen or server response gives the instructor's side the transcript. A test proves the second half. |
| M4 | **Settings and notice** | The owner's page: rubric items and weights (default 40 / 35 / 25), the TA's instructions with "reset to default", the required statement of how the conversation counts. The notice screen before a conversation. | Changing the rubric or instructions changes the next conversation; a conversation cannot start until the notice has been shown. |
| M5 | **Deploy and show** | GitHub Pages, Render and Neon set up for this project; allowed origins; caps on; a short script for showing it to Prof. Lumbroso. | The public address works end to end from a browser that has never seen it, including after the server has gone to sleep. |

**Two repository fixes at the start of M1.** Both were raised earlier in conversation and not yet answered; accepting this plan accepts them.
- *Line endings*: add a `.gitattributes` forcing Unix line endings and convert the working files. Nearly every file here has Windows line endings over Unix ones in git, which breaks multi-line `just` recipes (`just safe-commit` fails). Agent Rooms had the same problem and carries the same fix, approved by 3XIA00 on 2026-11-12 (its `.gitattributes`).
- *Node version*: add `.tool-versions` with `nodejs 26.13.1`, the same as Agent Rooms. Without it `npx` does not run in this folder, which is why the project's ADR tools failed to connect.

**Each milestone gets its own short ADR** when it starts, as Agent Rooms' did, for the decisions that only show up while building.

---

## Questions

*How to answer: replace `[Fill this in]` under a question. A letter is enough; a sentence, a mix of two options, or "none of these" is just as complete.*

### QST-REPORT-CHECK: The instructor cannot read the conversation. Who checks that the report is true to it?
- Status: answered
- Why asking: You decided in ADR-0004 that "even professor cannot see the detailed conversation". The instructor still decides the grade from the AI's summary and suggested score (ADR-0001). An AI summary can misstate what a student said, and with the conversation hidden the instructor has no way to notice. The only person who knows what was said is the student. This shapes milestone 3.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — student-sees-and-responds**: After a review conversation the student is shown the summary that goes to the instructor and can attach a short response ("this leaves out that I…"). The instructor sees the report and the response together. The suggested score still appears to the student only when the instructor releases it (ADR-0005).
- **B — student-can-also-release**: A, and in addition a student who disagrees with the report may choose to share the conversation itself with the instructor. Only the student can do this; the instructor cannot request it through the tool.
- **C — second-AI-check**: No one sees more than today. A second AI pass compares the report with the conversation and marks the report "needs a look" when they disagree.
- **D — no-check**: The report goes to the instructor as written.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**B — student-can-also-release.** *Rationale*: It keeps your promise exactly (the instructor cannot see the conversation unless the student decides otherwise) and puts the check in the hands of the one person able to make it. It also serves the founding brief's "fair grades": a student has something to point to if the summary is wrong. C checks an AI with an AI and leaves the student with no say. *Confidence*: 0.75 — because the gap follows directly from ADR-0001 and ADR-0004 taken together; how often summaries are actually wrong is unmeasured until milestone 3. *If wrong*: if Prof. Lumbroso does not want student responses arriving with reports, this flips to C.

**ANS:** (by 3XIA00, 2026-12-11)
B. your design and reasoning makes very much sense.

---

### QST-TA-READS: How much of the student's repository does the TA read?
- Status: answered
- Why asking: You said in ADR-0004 that the work is a repository link and "It is students' job to write a clear readme". The TA can ask sharper questions the more it has read, but each extra file costs money on every reply and more can go wrong. The first course (ADR-0002) teaches a method in which a project keeps written records of its decisions inside the repository. This shapes milestone 2.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — readme-only**: The README and nothing else.
- **B — readme-and-file-list**: The README plus the names of the files and folders (names only, no contents). The TA can ask "what does this part do?" and can notice a README that describes things the repository does not contain.
- **C — plus-decision-records**: B, plus the titles and one-line summaries of the project's decision records (`docs/adr/`) when the repository has them.
- **D — source-too**: C, plus the contents of source files up to a size limit.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**C — plus-decision-records.** *Rationale*: Your default rubric (ADR-0001) puts weight on why the student did the project and whether they designed it themselves, and in a course built on that method the decision records are where a student wrote those things down as they went. A file list is cheap and lets the TA check the README against reality. D is where cost and size grow fastest. *Confidence*: 0.6 — because it rests on Prof. Lumbroso's one-sentence description of the course, and I have not measured what this costs per reply. *If wrong*: if testing in milestone 2 shows the extra material makes replies slow or costly, or students' repositories turn out not to have such records, this flips to B.

**ANS:** (by 3XIA00, 2026-12-11)
A + optional B and C(adrs) by professor to turn on. B is built for any future potential professors, C is for professor Lumbroso because like he said: ideas are more important than codes.

---

## Decision

### Chosen

1. **The plan is accepted.** 3XIA00, in conversation, 2026-12-11: "you can go-ahead. I will build a neon database and send you the link." That also accepts the two repository fixes at the start of M1.
2. **Checking the report** (QST-REPORT-CHECK = B): after a review conversation the student sees the summary that goes to the instructor and can attach a response; a student who disagrees may choose to share the conversation itself with the instructor. Only the student can do that.
3. **What the TA reads** (QST-TA-READS): the README always. Two switches on the instructor's settings page, both off by default, add the list of file and folder names and the project's decision records. 3XIA00: the file list "is built for any future potential professors", the decision records are "for professor Lumbroso because like he said: ideas are more important than codes."

**Note on 3**: I recommended having the file list and decision records on by default. 3XIA00 made them the instructor's choice, which matches the rest of the design (ADR-0001: the tool does not decide for the instructor).

### Consequences

- M2 builds README reading plus the two switches; the switches live on the M4 settings page and are settable by configuration until that page exists.
- M3 builds the student's view of the summary, the response box, and the student-only "share this conversation with my instructor" action. The test that the instructor's side never receives a conversation has one exception to cover: a conversation its student chose to share.

---

## What I need from 3XIA00 before M1

- **A database for this project**: a Neon project (or a separate branch) for AI-TA, with its connection string in an untracked `.env` file in this folder as `DEV_BRANCH=…`, the name Agent Rooms uses. Agent Rooms' tests run against a real database and so will these. I have not read Agent Rooms' `.env` and will not use its database.
- **A model key** (needed from M2): `OPENROUTER_KEY=…` in the same `.env`. Whether it is the same key as Agent Rooms' is 3XIA00's choice.

---

## Open Follow-ups

- [ ] Concern: GitHub limits how often a server may read public repositories without identifying itself, and Render's free servers share addresses with other people's. If that limit is hit in M2, the server will need a GitHub token of its own.
- [ ] Concern: a README is text written by the student and can contain instructions aimed at the TA. M2 has to mark fetched material as the student's content, and M3 needs a test with a README that tries to dictate the score.
- [ ] To test in M3: the same conversation reported several times, to see how much the summary and suggested scores vary (ADR-0001 follow-up).
- [ ] After phase 1: sign-in starting from `my-first-instrument`'s approach (ADR-0003), courses, invitations, per-course caps, instructors' own keys, file upload, and deleting conversations once reports are final (ADR-0004).

---

## Action Items

- [x] Say go on the plan, or change it - Owner: 3XIA00 (done 2026-12-11)
- [x] Answer the two questions - Owner: 3XIA00 (done 2026-12-11)
- [ ] Create the database and put `DEV_BRANCH` in `.env` - Owner: 3XIA00
- [ ] Start M1 and open its ADR - Owner: Colloquy 5.2

---

## Validation

- [ ] 3XIA00: the five milestones add up to what you want to show Prof. Lumbroso
- [ ] 3XIA00: nothing you expected in phase 1 is in the "leaves out" list

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's answers in ADR-0003, ADR-0004 and ADR-0005
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: initial draft of the plan and two questions
- Outcome: Draft

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00's go-ahead in conversation and both answers in the file
- Contributors: 3XIA00 (go-ahead, answers), Colloquy 5.2 (claude-fable-5-2; Decision section)
- Changes: Decision filled; bylines corrected to 3XIA00
- Outcome: Draft → Accepted; M1 started

---

## Links

- Related ADRs: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0003 — Stack and hosting](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) · [ADR-0004 — The conversation room](0004-the-conversation-room-built-from-agent-rooms.md) · [ADR-0005 — The instructor settings page](0005-the-instructor-settings-page.md)
- Related code: Agent Rooms, `my-first-ai-harness` at commit `c59c435` (its ADR-0003 phase plan and ADR-0004 to ADR-0007 milestone records are the model for this plan)
