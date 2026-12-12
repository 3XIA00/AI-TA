# AI-TA

An AI teaching assistant for learning and reviewing.

Anyone can create a **class** and give it what they are studying from: pasted notes, a syllabus, a problem set, a public GitHub repository. Everyone with the class's link shares a room with a TA that teaches from those materials. The TA follows the `vibe-learn` method: the answer first, a model of the idea in the learner's head, the course's real terms, one small example worked by hand, and a quiz only when asked. It gives no grade.

> **Status, 2026-12-11: early build, deployed.** A class can be created, its room works, and the TA teaches with text and drawings. It has been tried with the real model on test questions and in one real conversation. The page is live at **<https://3xia00.github.io/AI-TA/>**. Creating a class there needs a start code from the author, and the TA answers only while the author has it switched on. Opening a class's link needs neither.

> **The purpose changed on 2026-12-11.** The project began as a TA that talks with a student about submitted work and suggests a score to the instructor. That design was dropped ([ADR-0009](docs/adr/0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md)). Its records are kept as history.

## Where the project stands

Phase 1 is eight steps, without login, behind a start code, on a model key that was provided for this project ([ADR-0010](docs/adr/0010-build-plan-for-the-learning-ta-phase-1.md)). Four are done, the fifth is half done.

| Step | What | State |
|---|---|---|
| L1 | The `vibe-learn` method in English ([`src/agent/vibe-learn/`](src/agent/vibe-learn/)) | **Done**; the author still has to read the translation |
| L2 | A class with resources, and a room that holds several people | **Mostly built**: pasted text and GitHub repositories. Links to other public pages are still to do. |
| L3 | The TA teaches from the class with the full method | **Done** (2026-12-11): the full method, and a rule for when the TA answers in a shared room. In the first real conversation, on Claude Sonnet 5.5, a single question was taught well and three questions at once were squeezed into one reply. That led to a rule for answering in parts, one idea per reply, which was then checked with the real model and confirmed by the author ([ADR-0012](docs/adr/0012-several-questions-at-once-the-ta-answers-in-parts-at-the-learners-pace.md)). The shared-room rule has only been tested with a stand-in model. |
| L4 | Diagrams in the conversation | **Done** (2026-12-11, [ADR-0013](docs/adr/0013-drawings-and-markdown-in-the-tas-messages-cleaned-by-an-allow-list-l4.md)): the TA draws, and the page shows the drawing after cleaning it. Checked with the real model: eight answers, four with a drawing. |
| L5 | Deployed on GitHub Pages, Render and Neon, and the first real lessons there | **Deployed** on 2026-12-11: the page is published and the server answers. Still to do: a class created on the public address and opened by a second person, and the author's three real lessons there. |
| L6 | Diagrams paged through one change at a time | Not started |
| L7 | Memory: what each learner was taught, got wrong, and last recalled | Not started |
| L8 | What is left of deployment: checks on GitHub, link preview | Not started |

After phase 1, in order: login with each class on its creator's model key, PDF upload, private rooms and study groups, slides and images, internet search. The work list is in [TODO.md](TODO.md).

**What works today**

- Create a class: a name and, optionally, resources. A resource is text you paste, or a link to a public GitHub repository, whose README the server reads once. A class can hold 60,000 characters of resources in all; more is refused with the sizes shown. A private, missing or empty repository is refused with a reason.
- Open the class's link, type a name, and talk in its room with everyone else who has the link. Messages arrive live. The room shows what the TA teaches from (titles and sizes, not the text).
- The TA is given its instructions and the class's resources, and answers in the room. The instructions are a part about this page ([`src/agent/page-instructions.md`](src/agent/page-instructions.md)) followed by the whole `vibe-learn` method ([`src/agent/vibe-learn/`](src/agent/vibe-learn/)). Text in a resource that tries to give the TA orders is passed to it as material, not as instructions.
- The TA draws. Where a thing has a shape (a structure, something that moves, a before and an after), it writes a small drawing, and the page shows it in the conversation, readable in light and dark. The page does not trust the drawing: it builds it again from a short list of drawing elements, so a script, a link, an image or a style cannot survive ([`src/client/drawing.ts`](src/client/drawing.ts)). The TA's text is shown as Markdown (bold, lists, tables, code), and an image address in it is never loaded. What a person types is shown exactly as typed.
- When a learner asks several things at once, the TA teaches one idea in full, with its terms and one worked example, and offers the next; the learner says when to go on.
- The TA waits for a quiet moment before it answers, so a thought sent as two messages gets one answer. Alone in a room, you always get an answer. With several people, a small model first decides whether the newest messages are meant for the TA; a message with the TA's name in it is always answered, and the page says so.
- When the model cannot be reached, the TA says so once instead of leaving people waiting, and answers what was waiting when it can again.
- Choose the model. On the owner page the owner ticks which of nine models may be used and which one is the default, with each model's price and what three test answers from it cost and showed. When two or more are offered, each person in a room picks the model that writes the answers to their own messages, and every answer names the model that wrote it. Until the owner offers more, one model answers and there is nothing to choose. Every model on the list has answered as a TA and been read; one that could not answer in time was taken off ([ADR-0015](docs/adr/0015-model-choice-the-owner-offers-models-each-person-in-a-room-chooses-one.md)). Every model is called with the same settings, so a model that writes a lot can be cut off.
- Send long context as a file: attach a `.txt` or `.md` file of up to 100,000 characters to a message, or type as usual (4,000 characters, several lines, Enter sends). Text too long to type becomes a file in one click. The file is shown closed in the room, and the TA reads it with the message. The TA reads the newest part of a room that fits about 30,000 tokens, so a long room or a large file does not make every later answer cost more ([ADR-0014](docs/adr/0014-attach-a-text-file-to-a-message-and-the-ta-reads-the-room-by-size.md)).
- Reload the page or lose the connection, and come back as the same person with nothing missed.
- An owner page at `#/admin`, behind a password, with a switch that turns the TA on or off and the daily limit in dollars, which the owner can change there without restarting the server. The TA is off by default, so a fresh server never spends money by surprise.
- Limits on cost: 20 TA replies an hour in one room, 300 a day in total, and a daily limit in US dollars that the owner sets on the owner page (2 unless set). The server counts what each model call cost and keeps the count in the database; the owner page shows what was spent today. This count is the only spending limit there is, because the key the project runs on cannot carry one. It errs on the high side: a call that runs out of time is counted at the most it can have cost.
- The first screen and the "type a name" screen say what is stored, who can read it, that messages are sent to an AI service, and whom to ask to have a class deleted.

**What does not exist yet**

- Proof that the TA teaches well: one real conversation and some thirty answers to test questions have been read, and the rest is tested with a stand-in model. The author's real lessons on the deployed page come next.
- Automated checks on GitHub. The tests run on the author's machine before every commit; GitHub only typechecks and builds the page.
- Pictures that are paged through one change at a time (step L6). A drawing is one still picture.
- Adding or changing a class's resources after it is created.
- Memory across visits, and login.
- A way to delete a class from the page. The page says what is stored and whom to ask; the deleting is done by hand in the database.

## Run it locally

You need Node 26 (the exact version is in `.tool-versions`), [`just`](https://github.com/casey/just), and a Postgres database. The project uses a free [Neon](https://neon.com) database with a branch named `dev`.

1. Install the dependencies:
   ```bash
   npm ci
   ```
2. Create a file named `.env` in the project folder. It is ignored by git; never commit it.
   ```
   DEV_BRANCH=postgresql://...      # connection string of the Neon "dev" branch
   ```
3. Start the server and the page together:
   ```bash
   npm run dev
   ```
4. Open <http://localhost:5173>. The tables are created on first start.

### Settings (environment variables)

Locally these go in `.env`; on the deployed server they go in the host's settings.

| Name | Needed | What it is |
|---|---|---|
| `DEV_BRANCH` | locally, and for tests | The development database. Tests refuse to run without it, so they can never touch real data. |
| `DATABASE_URL` | on the deployed server | The production database. Used only when `DEV_BRANCH` is not set. |
| `OPENROUTER_KEY` | for the TA to answer | Key for [OpenRouter](https://openrouter.ai), which calls the model. Without it, rooms have people only. Use a key with a spending limit if you can; this project's key cannot carry one, so `DAILY_DOLLARS` and the owner page's limit are its only cap. |
| `ADMIN_TOKEN` | for the owner page | The password for `#/admin`. Without it that page is disabled. |
| `START_CODE` | on the deployed server | The code a person must type to create a class. Without it anyone who can reach the server can create one: fine on your own machine, not on the internet. |
| `GITHUB_TOKEN` | before many people use this | Raises GitHub's limit on reading repositories from 60 requests an hour to 5,000. It needs no permissions; public repositories are readable without it. |
| `AGENT_NAME` | no | The TA's display name. Default `TA`. |
| `AGENT_MODEL` | no | The model that teaches until the owner chooses a default on the owner page (ADR-0015). Default `anthropic/claude-sonnet-5.5`, chosen after the model trial (ADR-0011). |
| `DAILY_DOLLARS` | no | The TA stops for the day once its model calls have cost this many US dollars. Default 2. This is the starting value: a limit saved on the owner page replaces it and is kept in the database. |
| `AGENT_DECISION_MODEL` | no | The small model asked, in a room with several people, whether the TA should answer. Default `anthropic/claude-haiku-5.5`. |
| `ALLOWED_ORIGINS` | on the deployed server | Comma-separated web addresses allowed to use the server. Default `http://localhost:5173`. |
| `PORT` / `SERVER_PORT` | no | The server's port. Default `3001`. |

### Deploy it

This project's own deployment was made this way on 2026-12-11. From then on, every push to `main` publishes the page again, and Render deploys the server again if the service was set up to follow the branch.

The page is published by GitHub, the server runs on Render, and the server uses the Neon database's main branch. Do the steps in this order, because each needs the address the one before it produces.

1. **Render, the server.** In Render's dashboard choose New → Blueprint and pick this repository; Render reads [`render.yaml`](render.yaml) and asks for four values. (Or create a Web Service by hand with the settings in that file: build command `npm ci --omit=dev`, start command `npm start`, health check path `/api/health`, and its environment values.)
   - `DATABASE_URL`: the connection string of Neon's **main** branch (not `dev`: the tests write to that one).
   - `OPENROUTER_KEY`: the model key.
   - `ADMIN_TOKEN`: a long random password for the owner page. `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"` prints one.
   - `START_CODE`: the code people must give to create a class.

   When the service is live, `https://<your-service>.onrender.com/api/health` answers `{"ok":true}`. Keep that address without `/api/health`.
2. **GitHub, the page.** In the repository's Settings:
   - Pages → Build and deployment → Source: **GitHub Actions**.
   - Secrets and variables → Actions → Variables → New repository variable: `SERVER_URL` = the Render address, with no slash at the end.
   - Actions → "Publish the page on GitHub Pages" → Run workflow. (Every later push to `main` runs it by itself. A run before `SERVER_URL` is set fails at the step "The server's address must be set", on purpose.)
3. **The owner page.** Open `https://<owner>.github.io/<repository>/#/admin`, give the `ADMIN_TOKEN`, set the daily limit in dollars, and switch the TA on. It is off on a fresh database.
4. **Try it** before giving the address to anyone: create a class with the start code, open its link in a second browser, and ask the TA something.

If the page is served from another address than `https://3xia00.github.io`, change `ALLOWED_ORIGINS` in Render's settings to it: the server refuses pages from anywhere else. On Render's free plan the server sleeps when nobody uses it, and the first visit after a pause takes up to a minute; the page says so while it waits.

### Checks

```bash
just gate
```

This runs the template's project checks, the TypeScript typecheck, and the tests. The tests start the real server against the real `dev` database and drive the real page, so they need `DEV_BRANCH`. Every commit must pass it. Tests that call outside services (the paid model, the real GitHub) are separate (`npm run test:live`) and never part of the gate.

## How it is built

- **Page**: React and Vite, a static site (`src/client/`), served by GitHub Pages. The TA's text is shown with `react-markdown`; its drawings are rebuilt by the project's own code (`src/client/drawing.ts`).
- **Server**: Node with plain `http` and WebSockets (`src/server/`), on Render's free plan. Node runs the TypeScript directly; there is no build step for the server.
- **Database**: Postgres on Neon's free plan: the `main` branch for the deployed server, the `dev` branch for development and tests.
- **Model**: called through OpenRouter (`src/agent/`). Claude Sonnet 5.5 teaches; Claude Haiku 5.5 decides, in a room with several people, whether a message is meant for the TA.
- **Shared types**: `src/shared/protocol.ts` is the one definition of every message the page and server exchange.

TypeScript throughout.

## How decisions are made

Every decision is written down before it is built, as a numbered record in [`docs/adr/`](docs/adr/), with the question, the options, a recommendation and the author's answer. Read these to learn why something is the way it is:

- [ADR-0009](docs/adr/0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md): the change of purpose, from a grading TA to a learning TA
- [ADR-0010](docs/adr/0010-build-plan-for-the-learning-ta-phase-1.md): the plan for phase 1
- [ADR-0011](docs/adr/0011-the-tas-default-model-from-the-first-model-trial.md): the model trial, the default model (Claude Sonnet 5.5) and the daily limit in dollars
- [ADR-0012](docs/adr/0012-several-questions-at-once-the-ta-answers-in-parts-at-the-learners-pace.md): several questions at once are answered in parts, at the learner's pace; the page shows bold
- [ADR-0013](docs/adr/0013-drawings-and-markdown-in-the-tas-messages-cleaned-by-an-allow-list-l4.md): the TA's drawings, how the page makes them safe to show, and Markdown in the TA's text
- [ADR-0014](docs/adr/0014-attach-a-text-file-to-a-message-and-the-ta-reads-the-room-by-size.md): attaching a text file to a message, and the TA reading the room by size
- [ADR-0015](docs/adr/0015-model-choice-the-owner-offers-models-each-person-in-a-room-chooses-one.md): the owner offers models, each person in a room chooses one; the check of the models the trial left out
- [ADR-0003](docs/adr/0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md): hosting on free plans; login comes after phase 1
- [ADR-0007](docs/adr/0007-milestone-1-the-agent-rooms-base-what-was-kept-and-what-was-removed.md): the base, adapted from Agent Rooms
- [ADR-0008](docs/adr/0008-milestone-2-the-ta-reads-the-repository-and-answers-in-advice-mode.md): the start code, reading a repository, and keeping other people's text apart from the TA's instructions

History, superseded by ADR-0009 and ADR-0010: [ADR-0001](docs/adr/0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md), [ADR-0002](docs/adr/0002-first-deployment-scope-and-student-data.md), [ADR-0005](docs/adr/0005-the-instructor-settings-page.md), [ADR-0006](docs/adr/0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md), and parts of [ADR-0004](docs/adr/0004-the-conversation-room-built-from-agent-rooms.md).

Known shortcuts and compromises are listed in [docs/TECHNICAL-DEBT.md](docs/TECHNICAL-DEBT.md). Stories about how the working method paid off are in [docs/vignettes/](docs/vignettes/).

## Privacy

- This repository is public. It contains no passwords, keys or anyone's class materials or conversations, and must never.
- Stored on the server: a class's name and resources, the names people type, and every message in a room with any file attached to it. No email address, no password, no account. The browser remembers which name was used in which room.
- Anyone with a class's link can read its room and write in it. The person who runs the site can read everything stored.
- To write the TA's answers, a room's messages and attached files, the names in it and the class's resources are sent to OpenRouter and to the company whose model answers.
- There is no button to delete a class. The page says whom to ask, and the deleting is done by hand in the database.
- The page itself says all of this, on its first screen and before a person types a name ([ADR-0009](docs/adr/0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md) made that a condition for anyone but the author using it).
- Put into a class only material you may share with the people you give the link to, and nothing private.

## Where this comes from

- The room server and chat page started as a copy of **Agent Rooms**, an earlier project by the same author.
- The teaching method is the author's own **vibe-learn** skill, translated into English here. The author wrote it with **Vibe Learning**, an app by Tasihi89 (MIT), as its inspiration; it is not a copy of that app.
- The publishing workflow is adapted from Agent Rooms' as well.
- The way of working (decision records, project checks, the `justfile`) comes from the **ADRs4AI human-AI collaboration template**.
- The project is built by 3XIA00 with Claude (Anthropic) in Claude Code.

[ATTRIBUTION.md](ATTRIBUTION.md) says exactly which files came from where. The `LICENSE` and `NOTICE` files in this repository are the template's (Apache-2.0). A licence for AI-TA's own code has not been chosen yet.
