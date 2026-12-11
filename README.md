# AI-TA

> **The purpose of this project changed on 2026-12-11.** It is becoming a TA that helps people learn and review, with pictures, in classes anyone can create. The grading design described below has been dropped. The decision is [ADR-0009](docs/adr/0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md) and the new plan is [ADR-0010](docs/adr/0010-build-plan-for-the-learning-ta-phase-1.md). None of the new plan is built yet, so the rest of this page still describes what was built for the old purpose, most of which carries over. It is rewritten when the first step that changes the page lands.

An AI teaching assistant that talks with a student about a project they have submitted.

The student shows they understand their own work and gets feedback. The TA writes a summary with a suggested score. **The instructor decides the grade**, and sees that summary, never the conversation itself. The aim is fair grading that rewards effort and creativity without the pressure that makes students afraid of mistakes.

> **Status, 2026-12-11: early build, not usable for a class yet.**
> There is a working one-to-one chat room. The TA that reads a project and talks about it is the next milestone. Nothing is deployed. Only the author's own work is used for testing.

## Where the project stands

Phase 1 is a working AI-TA room without login, in five milestones ([ADR-0006](docs/adr/0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md)).

| Milestone | What | State |
|---|---|---|
| M1 | The base: a one-to-one conversation room, adapted from Agent Rooms | **Built.** ([ADR-0007](docs/adr/0007-milestone-1-the-agent-rooms-base-what-was-kept-and-what-was-removed.md)) |
| M2 | The TA reads a public GitHub repository's README and talks in *advice* mode (no score) | **In progress**: built and tested with a stand-in model. Not yet tried with the real model on a real project; "re-read my repository" and two optional settings are still to do. ([ADR-0008](docs/adr/0008-milestone-2-the-ta-reads-the-repository-and-answers-in-advice-mode.md)) |
| M3 | *Review* mode: the conversation ends in a report with a suggested score; the student sees the summary and can respond | Not started |
| M4 | Settings page: rubric, the TA's instructions, the notice students read | Not started |
| M5 | Deployed on GitHub Pages, Render and Neon; a demo script | Not started |

The work list is in [TODO.md](TODO.md).

**What works today**

- Start a conversation by pasting a link to a public GitHub repository (and a start code, if the server has one set); get the conversation's link; send and receive messages live. The server reads the repository's newest commit and README from GitHub and shows which commit it read; a private, missing or empty repository is refused with a reason.
- The TA is given its instructions for advice conversations ([`src/agent/advice-instructions.md`](src/agent/advice-instructions.md)) and the README, and answers in the conversation. It gives no score. Text in a README that tries to give the TA orders is passed to it as material to discuss, not as instructions.
- Reload the page or lose the connection, and come back as the same person with nothing missed.
- An owner page at `#/admin`, behind a password, with one switch that turns the TA on or off. It is off by default, so a fresh server never spends money by surprise.
- Limits on cost: 20 TA replies an hour in one conversation, 300 a day in total.

**What does not exist yet**

- Proof that the TA's advice is any good: it has only been tested with a stand-in model.
- Re-reading a repository after the student changes it; reading more than the README.
- Review mode, the report, the settings page, login, and any deployment.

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
| `OPENROUTER_KEY` | for the agent to answer | Key for [OpenRouter](https://openrouter.ai), which calls the model. Without it, conversations have people only. Use a key with a spending limit. |
| `ADMIN_TOKEN` | for the owner page | The password for `#/admin`. Without it that page is disabled. |
| `GITHUB_TOKEN` | before a class uses this | Raises GitHub's limit on reading repositories from 60 requests an hour to 5,000. It needs no permissions; public repositories are readable without it. |
| `START_CODE` | on the deployed server | The code a person must type to start a conversation. Without it anyone who can reach the server can start one: fine on your own machine, not on the internet. |
| `AGENT_NAME` | no | The agent's display name. Default `TA`. |
| `AGENT_MODEL` | no | The model to call. Default `anthropic/claude-haiku-5.5`. |
| `ALLOWED_ORIGINS` | on the deployed server | Comma-separated web addresses allowed to use the server. Default `http://localhost:5173`. |
| `PORT` / `SERVER_PORT` | no | The server's port. Default `3001`. |

### Checks

```bash
just gate
```

This runs the template's project checks, the TypeScript typecheck, and the tests. The tests start the real server against the real `dev` database and drive the real page, so they need `DEV_BRANCH`. Every commit must pass it. Tests that call outside services (the paid model, the real GitHub) are separate (`npm run test:live`) and never part of the gate.

## How it is built

- **Page**: React and Vite, a static site (`src/client/`). Will be served by GitHub Pages.
- **Server**: Node with plain `http` and WebSockets (`src/server/`). Will run on Render's free plan.
- **Database**: Postgres on Neon's free plan.
- **Model**: called through OpenRouter (`src/agent/`).
- **Shared types**: `src/shared/protocol.ts` is the one definition of every message the page and server exchange.

TypeScript throughout.

## How decisions are made

Every decision is written down before it is built, as a numbered record in [`docs/adr/`](docs/adr/), with the question, the options, a recommendation and the author's answer. Read these to learn why something is the way it is:

- [ADR-0001](docs/adr/0001-what-the-ta-conversation-is-for-and-who-holds-the-grade.md): what the conversation is for, and who holds the grade
- [ADR-0002](docs/adr/0002-first-deployment-scope-and-student-data.md): first deployment and student data
- [ADR-0003](docs/adr/0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md): hosting on free plans; login comes after phase 1
- [ADR-0004](docs/adr/0004-the-conversation-room-built-from-agent-rooms.md): one-to-one rooms; the instructor sees the report, not the conversation
- [ADR-0005](docs/adr/0005-the-instructor-settings-page.md): advice and review modes; what an instructor can set
- [ADR-0006](docs/adr/0006-phase-1-build-plan-a-working-ai-ta-room-without-login.md): the phase 1 plan

Known shortcuts and compromises are listed in [docs/TECHNICAL-DEBT.md](docs/TECHNICAL-DEBT.md). Stories about how the working method paid off are in [docs/vignettes/](docs/vignettes/).

## Privacy

- This repository is public. It contains no passwords, keys or student data, and must never.
- Until an instructor or the university approves otherwise, only the author's own work is given to the TA ([ADR-0002](docs/adr/0002-first-deployment-scope-and-student-data.md)).

## Where this comes from

- The room server and chat page started as a copy of **Agent Rooms**, an earlier project by the same author.
- The way of working (decision records, project checks, the `justfile`) comes from the **ADRs4AI human-AI collaboration template**.
- The project is built by 3XIA00 with Claude (Anthropic) in Claude Code.

[ATTRIBUTION.md](ATTRIBUTION.md) says exactly which files came from where. The `LICENSE` and `NOTICE` files in this repository are the template's (Apache-2.0). A licence for AI-TA's own code has not been chosen yet.
