<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Stack and hosting: GitHub Pages, Render, Neon and Neon Auth on free plans

- **Date**: 2026-12-11
- **Iteration**: 2
- **Status**: Accepted
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: Page on GitHub Pages, server on Render, database on Neon, all on free plans. Phase 1 has no login. Later, everyone signs in through Neon Auth, whoever creates a course is its instructor, and the model is paid by 3XIA00's capped key for now and by each instructor's own key in future.

---

## Originating Context

**Source**: Human dump — 3XIA00's message of 2026-12-11, quoted in full:

> I have answered the questions. Some additional ideas: I want this project be built with github page(frontend)+render(server)+neon(database) with all free plans. We use neon auth for login. Conversation room can take my agent rooms as inspiration: D:\CIS MSE\7000\my-first-ai-harness. You can visit https://3xia00.github.io/my-first-ai-harness/#/r/2gMB6I9aWhdglxQ1XqDblg and try it with claude in chrome.

This ADR takes the first two sentences. The conversation room is ADR-0004.

**Agency Grant**: None stated. The hosting choice is 3XIA00's and is recorded as decided; I am raising what I found when I checked it.

---

## Explicitation

**What I understand**:

1. Three free services, the same three as Agent Rooms (`my-first-ai-harness`): the page students and instructors open is static files on GitHub Pages; a server on Render does the work; Neon holds the Postgres database.
2. Login uses Neon Auth, the login service Neon offers alongside the database. This replaces the "account & password or access token" choice in the ADR-0001 answer: an instructor's account is a Neon Auth account.

**What I checked on 2026-12-11** (read from each provider's own pages, not run):

| Service | Free-plan fact | What it means here |
|---|---|---|
| Render | A free web service stops after 15 minutes with no traffic and takes about a minute to wake. Files written to its disk are lost when it stops. 750 running hours a month per account. | The first student to arrive after a quiet spell waits about a minute. Nothing can be kept in files on the server; everything goes in the database. Agent Rooms draws on the same 750 hours. |
| Neon database | 1 GB of storage per project, 100 compute-hours a month, pauses after 5 minutes idle and resumes in under a second. | Plenty for text conversations. Not a place for uploaded files (see ADR-0004 QST-SUBMISSION). |
| Neon Auth | Free up to 60,000 monthly users. Users are rows in the same database (`neon_auth.user`). The server checks a signed token that lasts 15 minutes. Anyone can sign up; limiting sign-up is "coming soon". The token cannot carry our own fields. Email verification is off by default. | Who is an instructor and who is a student has to live in our own tables. We cannot stop strangers creating accounts, only stop accounts from doing anything. |
| GitHub Pages | Static files only. On GitHub's free plan the repository must be public (from memory, not re-checked today). | The code is public. No secrets and no student data may ever be committed. |

**The finding that needs a decision**: Neon Auth keeps a signed-in browser signed in with a cookie that belongs to Neon's address. Our page will live at a `github.io` address. Neon's roadmap page says: "Standalone architectures ... are not yet supported", because those cookies "cannot be securely shared between frontend and backend applications on different domains", status "Coming soon". Neon's token page adds that when the app is on a different address than the login service there are "further limitations, notably Safari ITP blocking third-party cookies". Against that, Neon also publishes a guide for exactly our shape (a React page plus a separate server that checks tokens). My reading: sign-in from our page will probably work in Chrome and may fail in Safari and in any browser set to block third-party cookies. I have not tested it. QST-AUTH-CROSS-SITE is this.

**One thing "free plans" does not cover**: the AI model. Every TA reply is a paid call to a model provider. QST-MODEL-COST is this.

**Assumptions**:

- The code is TypeScript on Node with a React page, as in Agent Rooms (ADR-0004 asks how much is reused).
- One Neon project and one Render service for this project, separate from Agent Rooms'.

**Confirm**: 3XIA00.

---

## Questions

*How to answer: replace `[Fill this in]` under a question. A letter is enough; a sentence, a mix of two options, or "none of these" is just as complete.*

### QST-AUTH-CROSS-SITE: Neon's docs say login from a page on another domain is not fully supported yet. What do we do?
- Status: answered
- Why asking: Our page will be at a `github.io` address and Neon Auth runs at a Neon address. Neon's roadmap lists that arrangement as "not yet supported" and warns that Safari blocks the cookie it relies on, although Neon also publishes a guide for a page with a separate server. If students on iPhones or Safari cannot sign in, nothing else matters, so this is the first thing to settle.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — try-first**: Keep your stack exactly. Make sign-in the very first thing built, put it on the real GitHub Pages address, and test it in Chrome, Safari, Firefox and on a phone before building anything else. If it works everywhere, carry on.
- **B — own-login-on-Render**: Do not use Neon Auth. The Render server runs login itself with Better Auth (the open-source library Neon Auth is built on), users stored in the same Neon database. The page holds a token instead of depending on a cross-site cookie. More code for us to own; no waiting on Neon's roadmap.
- **C — move-the-page**: Keep Neon Auth but serve the page from the Render server instead of GitHub Pages, so page and login traffic share one address. Drops GitHub Pages, and the first page load waits about a minute whenever the server is asleep.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — try-first.** *Rationale*: It keeps the stack you chose and costs about a day to find out, and Neon's own React-plus-server guide suggests it works at least in some browsers. The roadmap sentence and the Safari warning are from Neon's pages (`neon.com/docs/auth/roadmap`, `neon.com/docs/auth/guides/plugins/jwt`), so the risk is real and should be tested first, not discovered last. *Confidence*: 0.6 — because I read the documentation and ran nothing; the pages partly contradict each other. *If wrong*: if sign-in fails in Safari or on a phone from the `github.io` address, this flips to B. (That Better Auth can work by token without a cross-site cookie is from memory and would need checking before B is built.)

**ANS:** (by 3XIA00, 2026-12-11)
I already used that login function in D:\CIS MSE\7000\my-first-instrument. For phase 1 we dont do login yet, we just build a workable project.

---

### QST-WHO-SIGNS-IN: Do students sign in, or only instructors?
- Status: answered
- Why asking: Agent Rooms has no accounts: a room is a secret link and a visitor types any name. Here a conversation ends in a suggested score for a particular student, so the tool has to know who is speaking. This decides the database tables and the first screens.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — everyone-signs-in**: Instructors and students all sign in through Neon Auth. A student sees only their own conversations and feedback and can come back to them later.
- **B — instructors-only**: Only instructors have accounts. The instructor gives each student a personal secret link, as in Agent Rooms; whoever opens the link is treated as that student.
- **C — school-accounts-only**: Everyone signs in, and only school email addresses are accepted. Neon Auth cannot restrict sign-up by email domain today, so our server would check the address after sign-in and refuse others.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — everyone-signs-in.** *Rationale*: A secret link can be forwarded, and then someone else speaks as the student in a conversation that produces a score. An account also lets a student return to their feedback. C is A plus a rule that can be added later as an instructor setting. *Confidence*: 0.7 — because the reasoning is about identity and does not depend on anything untested, but I do not know whether Penn would require its own login for a real course. *If wrong*: if QST-AUTH-CROSS-SITE shows student sign-in is unreliable on phones, or creating accounts turns out to be a barrier in the first course, this flips to B for that course.

**ANS:** (by 3XIA00, 2026-12-11)
A. everyone signs in with instructors having more permissions. We can discuss futher in later phases.

---

### QST-MODEL-COST: Who pays for the AI model?
- Status: answered
- Why asking: The free plans cover the page, the server and the database, not the AI model. Each TA reply and each report is a paid call. Agent Rooms uses your own OpenRouter key with caps (20 replies an hour per room, 300 a day). A real course has many students holding long conversations, and the key's owner is also the party sending student work to the model provider.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — your-key-with-caps**: One key of yours on the server, with hard limits per course and per day, as in Agent Rooms. Simplest. You pay for every course, and a conversation can hit the limit partway through.
- **B — instructor-key**: Each instructor enters their own model key on the settings page. It is stored encrypted on the server and never sent to a browser. Costs you nothing, and the instructor chooses which provider sees their students' work.
- **C — trial-then-own-key**: Your key covers a small trial allowance per course; beyond it the instructor must enter their own key.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — your-key-with-caps, built so B can be added.** *Rationale*: Until other instructors arrive, the only user is you testing on your own work (ADR-0002), and Agent Rooms already has the cap logic (`src/server/demo-agent.ts`). The model call sits behind one function there (`src/agent/llm.ts`), so taking the key from a course's settings later is a small change. *Confidence*: 0.65 — because it fits today's situation, but I do not know what Prof. Lumbroso's course would need. *If wrong*: if his course must use a university-approved AI account for student work, this flips to B before the first enrolled student.

**ANS:** (by 3XIA00, 2026-12-11)
A for now so that I can present to professor but B for future.

---

### QST-INSTRUCTOR-ROLE: How does an account become an instructor?
- Status: answered
- Why asking: In your ADR-0001 answer the settings page needed "account&password or access token". With Neon Auth the account is the login. But Neon Auth lets anyone sign up and cannot mark an account as an instructor, so our own tables must record it, and something has to decide who gets marked. It also interacts with QST-MODEL-COST: if your key pays, anyone who can become an instructor can spend your money.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — course-creator**: Any signed-in person can create a course and is that course's instructor. They add students and helpers to it. Nobody is an instructor "of the site", only of their own courses. Fits "any professor can use it" directly.
- **B — approved-list**: You keep a list of email addresses allowed to create courses. Everything else works as in A.
- **C — instructor-code**: Signing in and entering a secret code you hand out makes an account able to create courses.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**B — approved-list, while your key pays.** *Rationale*: B is A with one check in front of "create a course", so nothing is thrown away when it opens up; and while QST-MODEL-COST is answered A, an open "create a course" button is an open tap on your model budget. *Confidence*: 0.65 — because it depends on the answer to QST-MODEL-COST. *If wrong*: if instructors bring their own keys (QST-MODEL-COST = B), there is no reason left for the list and this flips to A.

**ANS:** (by 3XIA00, 2026-12-11)
A. This is exactly what I want to build

---

## Supporting Materials

### DOC: sources read on 2026-12-11

- Neon Auth roadmap (cross-domain limitation, supported sign-in methods): `https://neon.com/docs/auth/roadmap`
- Neon Auth tokens (15-minute signed token, Safari warning, no custom fields): `https://neon.com/docs/auth/guides/plugins/jwt`
- Neon Auth flow (cookie, `neon_auth` tables, open sign-up): `https://neon.com/docs/auth/authentication-flow`
- Neon guide for a React page with a separate server: `https://neon.com/guides/react-neon-auth-hono`
- Neon free plan and pricing (1 GB, 100 compute-hours, 60k users): `https://neon.com/docs/introduction/free-plan`, `https://neon.com/pricing`
- Render free services (15-minute stop, one-minute wake, 750 hours, files lost): `https://render.com/docs/free`

The Neon pages were read for me by a helper agent and reported back; I did not open them myself. The install package name for Neon Auth differs between Neon's own pages, so it has to be confirmed from the quick start when sign-in is built.

---

## Decision

### Chosen

1. **Hosting**: GitHub Pages for the page, Render for the server, Neon for the database, all on free plans (3XIA00, 2026-12-11).
2. **Login** (QST-AUTH-CROSS-SITE): phase 1 has no login; the aim is a working project first. Login comes in a later phase and uses Neon Auth. 3XIA00 has already used Neon Auth in `my-first-instrument`.
3. **Who signs in** (QST-WHO-SIGNS-IN = A): everyone, students and instructors, with instructors having more permissions. Details in a later phase.
4. **Who pays for the model** (QST-MODEL-COST = A now, B later): 3XIA00's key with caps, so the project can be shown to Prof. Lumbroso; each instructor's own key in future.
5. **Becoming an instructor** (QST-INSTRUCTOR-ROLE = A): any signed-in person can create a course and is that course's instructor. 3XIA00: "This is exactly what I want to build."

**What `my-first-instrument` shows about login** (I read its `auth.py` and README at commit `b733783`): there the *server* signs the user in. The sign-in form posts to the project's own server, the server calls Neon Auth (`/sign-in/email`, with an `Origin` header), receives the session, and trades it at `/token` for the signed 15-minute token. The browser never holds a Neon cookie. That is not the arrangement Neon's roadmap warns about (a browser page on one site talking straight to Neon Auth on another), so it does not test that case; it sidesteps it. The cost, named in that project's own README: "a password crosses this process on its way to Neon." For the later login phase this is the path I would start from, because it is already working code of 3XIA00's on the same hosts. It covers email-and-password sign-in; sign-in with Google or GitHub through that path is untested.

**Trade-off accepted**: I recommended an approved list of instructors while 3XIA00's key pays; 3XIA00 chose open course creation. Once login exists and until instructors bring their own keys, anyone who signs up can create a course and draw on that key, so the per-course and per-day caps are what protects it. They must exist before login is switched on.

### Consequences

- Phase 1 is built without accounts, the way Agent Rooms works today: a conversation is reached by a secret link. ADR-0006 is the build plan.
- The server keeps nothing on disk; all state is in the database.
- The page must cope with a server that is waking up, and reconnect when the connection drops (Agent Rooms already does both, its ADR-0008).
- Roles (instructor, student) are our own tables keyed to `neon_auth.user.id`.
- The repository is public: secrets live only in Render's and GitHub's settings and in an untracked `.env`.

---

## Open Follow-ups

- [ ] Concern: storing enrolled students' conversations on personal free-plan accounts is part of what Prof. Lumbroso and Penn would need to approve (ADR-0002 action item).
- [ ] Concern: Render's 750 free hours are shared with Agent Rooms. Two services that are each kept awake all month would exceed it.
- [ ] Future task: decide whether to turn on email verification in Neon Auth before real students sign in.

---

## Action Items

- [x] Answer the four questions - Owner: 3XIA00 (done 2026-12-11)
- [ ] When the login phase starts: write its ADR, starting from `my-first-instrument`'s server-side sign-in, and put the per-course caps in place first - Owner: Colloquy 5.2

---

## Validation

- [ ] 3XIA00: the hosting decision is recorded as intended
- [ ] 3XIA00: the free-plan table matches what you see in your own Render and Neon accounts

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's message choosing the stack
- Contributors: 3XIA00 (decision), Colloquy 5.2 (claude-fable-5-2; checks and questions)
- Changes: initial draft
- Outcome: Draft

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered all four questions in the file and pointed to `my-first-instrument` for login
- Contributors: 3XIA00 (answers), Colloquy 5.2 (claude-fable-5-2; Decision section, reading of `my-first-instrument`)
- Changes: Decision filled; login deferred past phase 1; bylines corrected to 3XIA00
- Outcome: Draft → Accepted

---

## Links

- Related ADRs: [ADR-0001](0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md) · [ADR-0002](0002-first-deployment-scope-and-student-data.md) · [ADR-0004 — The conversation room](0004-the-conversation-room-built-from-agent-rooms.md) · [ADR-0005 — The instructor settings page](0005-the-instructor-settings-page.md) · [ADR-0006 — Phase 1 build plan](0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)
- Related code: Agent Rooms, `my-first-ai-harness` (commit `c59c435`), its ADR-0007 (deployment) and ADR-0008 (reconnect); `my-first-instrument` (commit `b733783`), `auth.py` and its ADR-0006, ADR-0007
