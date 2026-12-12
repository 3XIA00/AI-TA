# Deploy your own copy of AI-TA

This guide is for someone who wants to run their own AI-TA: their own page, their own server, their own database and their own model key. It takes about an hour. Nothing in it needs a paid plan, except the model that writes the TA's answers.

The first deployment was made this way on 2026-12-11 and is still running. If a step here does not match what you see, please say so on the project's page: the guide has been followed once.

## Before you start: what you take on

- **You pay for the model.** Every answer of the TA is a paid call. With the default model one answer costs about 3 to 5 US cents; the dearest model on the list costs about four times that. Read [Cost and limits](#cost-and-limits) before you make the site public.
- **You hold other people's messages.** Everything people write in your rooms is stored in your database, and you can read all of it. The page tells every visitor this, and tells them to ask *you* when they want a class deleted ([Deleting a class](#deleting-a-class)).
- **Their messages go to an AI service.** To write an answer, the server sends the room's messages, the names in it, attached files and the class's resources to OpenRouter and to the company whose model answers. The page says so too. Check that this is acceptable where you teach before you invite students.
- **You may do this.** The whole repository is under the Apache License 2.0 ([`LICENSE`](LICENSE)): you may run your own copy, change it and build on it. A public fork passes the code on, so keep the `LICENSE` and `NOTICE` files in it and say what you changed; [ATTRIBUTION.md](ATTRIBUTION.md) is where this project does that for the files it took from elsewhere. It comes as it is, without warranty: what your copy stores and spends is your responsibility.
- **It is an early build.** There is no login. Anyone with a class's link can read and write in its room, and anyone with the start code can create a class.

## What you need

Four accounts, all with a free plan:

| Service | What it does here |
|---|---|
| [GitHub](https://github.com) | Holds your copy of the code and publishes the page (GitHub Pages) |
| [Neon](https://neon.com) | The Postgres database |
| [Render](https://render.com) | Runs the server |
| [OpenRouter](https://openrouter.ai) | Calls the model that writes the TA's answers. This one costs money as it is used. |

You do not need to install anything on your own computer to deploy. To change the code and test it first, see [Run it locally](README.md#run-it-locally).

## The steps

Do them in this order: each one needs something the one before it produces.

### 1. Your copy of the code

Fork this repository on GitHub (the **Fork** button), or create your own repository from it. Your page will be at `https://<your-name>.github.io/<repository-name>/`.

### 2. The database (Neon)

1. Create a project in Neon. It starts with one branch, usually named `main` or `production`.
2. Copy that branch's **connection string** (Neon offers a "pooled" one; use it). It starts with `postgresql://` and contains the database's password.

Keep it for step 4. **Never put it in a file you commit, in an issue, or in a chat.** The server creates its tables by itself the first time it starts.

### 3. The model key (OpenRouter)

1. Create a key at OpenRouter and add credit.
2. **Give the key a spending limit** if OpenRouter lets you. The server counts what it spends and stops at a daily limit, but a limit on the key itself is the one that holds even if the server's count is wrong.

Keep the key for step 4, with the same care as the database's address.

### 4. The server (Render)

1. In Render's dashboard choose **New → Blueprint** and pick your repository. Render reads [`render.yaml`](render.yaml) and asks for four values:

   | Value | What to give |
   |---|---|
   | `DATABASE_URL` | The connection string from step 2 |
   | `OPENROUTER_KEY` | The key from step 3 |
   | `ADMIN_TOKEN` | A long random password for the owner page. `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"` prints one; so does any password manager. |
   | `START_CODE` | The code a person must type to create a class. Choose your own, and give it only to people who may create classes. |

   (Or create a **Web Service** by hand with the settings in that file: build command `npm ci --omit=dev`, start command `npm start`, health check path `/api/health`, and its environment values.)

2. **Change `ALLOWED_ORIGINS`.** In the service's **Environment** settings it holds this project's own address. Set it to yours: `https://<your-name>.github.io`, with your name in lower case, with no slash and no repository name after it. The server refuses pages from anywhere else, so with the wrong value your page will say it cannot connect.
3. Look at `DAILY_DOLLARS` in the same place: the TA stops for the day once its calls have cost this many US dollars. The file says 5. You can change it later on the owner page.

When the service is live, `https://<your-service>.onrender.com/api/health` answers `{"ok":true}`. Keep that address, without `/api/health`.

### 5. The page (GitHub Pages)

In your repository's **Settings**:

1. **Pages → Build and deployment → Source**: choose **GitHub Actions**.
2. **Secrets and variables → Actions → Variables → New repository variable**:
   - `SERVER_URL` = the Render address from step 4, with no slash at the end. Required.
   - `CONTACT_URL` = where people should ask you to delete a class: `https://…` or `mailto:you@school.example`. Optional, but give people some way to reach you. Without it the page names your repository's **Issues** page. A fork has Issues switched off (Settings → General → Features → Issues switches them on); while they are off the page names no address, and the run warns you.
3. **Actions → "Publish the page on GitHub Pages" → Run workflow.** In a fork you may first have to allow workflows to run (the Actions tab asks).

A run before `SERVER_URL` is set fails at the step "The server's address must be set", on purpose, and GitHub sends you an email about it. Set the variable and run it again.

### 6. Switch the TA on (the owner page)

Open `https://<your-name>.github.io/<repository-name>/#/admin` and give the `ADMIN_TOKEN`.

1. Set the **daily limit** in dollars.
2. Under **Models**, tick the models people may choose and pick the default. Under each model's name is what three test answers from it cost and showed. With one model ticked, nobody sees a picker.
3. Turn the **TA** on. It is off on a new database, so a new deployment never spends money by surprise.

### 7. Try it before you tell anyone

Create a class with your start code, open its link in a second browser or a private window, and ask the TA something. Then open "What is stored, and who can read it" on the page and check that the address for deletion requests is yours.

## Cost and limits

The server has three limits. All three are its own; none of them replaces a limit on the key.

| Limit | Default | Where to change it |
|---|---|---|
| Dollars a day, across the whole site | 2 (the `render.yaml` in this repository sets 5) | The owner page, or `DAILY_DOLLARS` |
| TA replies an hour in one room | 20 | In the code (`src/server/ta.ts`) |
| TA replies a day, across the whole site | 300 | In the code (`src/server/ta.ts`) |

- The server counts each call at its model's list price and keeps the count in the database. The owner page shows what was spent today. A call that runs out of time is counted at the most it can have cost.
- The prices are written in [`src/shared/models.ts`](src/shared/models.ts), from OpenRouter's list on 2026-12-11. If OpenRouter changes a price, the count is wrong until that file is changed. `node scripts/ephemeral/2026-12-11-openrouter-model-list.mjs` compares the two, free of charge.
- What a person can make one answer cost: a class holds up to 60,000 characters of resources, and the TA reads up to about 30,000 tokens of the room, both on every answer. With the default model that is at most about 10 cents to read, plus the writing.
- **The start code is the only door.** Anyone who has it can create classes and make the TA answer until the daily limit. Change it in Render's settings if it gets out.

## Settings

On the server these go in Render's **Environment** settings. On your own computer they go in a file named `.env`, which git ignores.

| Name | Needed | What it is |
|---|---|---|
| `DATABASE_URL` | on the deployed server | The database's connection string. Used only when `DEV_BRANCH` is not set. |
| `DEV_BRANCH` | on your own computer, and for tests | A second database for development. Tests refuse to run without it, so they can never touch real data. Do not set it on the deployed server. |
| `OPENROUTER_KEY` | for the TA to answer | The model key. Without it, rooms have people only. |
| `ADMIN_TOKEN` | for the owner page | The password for `#/admin`. Without it that page is disabled and the TA cannot be switched on. |
| `START_CODE` | on the deployed server | The code a person must type to create a class. Without it anyone who can reach the server can create one. |
| `ALLOWED_ORIGINS` | on the deployed server | Comma-separated web addresses whose pages may use the server. Default `http://localhost:5173`. |
| `DAILY_DOLLARS` | no | The daily limit's starting value. Default 2. A limit saved on the owner page replaces it and is kept in the database. |
| `AGENT_NAME` | no | The TA's display name. Default `TA`. |
| `AGENT_MODEL` | no | The model that answers until you choose a default on the owner page. Default `anthropic/claude-sonnet-5.5`. |
| `AGENT_DECISION_MODEL` | no | The small model asked, in a room with several people, whether the TA should answer. Default `anthropic/claude-haiku-5.5`. |
| `GITHUB_TOKEN` | before many people use it | Raises GitHub's limit on reading repositories given as class resources, from 60 requests an hour to 5,000. It needs no permissions. |
| `PORT` / `SERVER_PORT` | no | The server's port. Render sets `PORT` itself. Default `3001`. |

Two more are not the server's but the page's, and are set as **repository variables** on GitHub (step 5): `SERVER_URL` and `CONTACT_URL`.

## Keeping it running

- **Every push to your `main` branch deploys.** GitHub publishes the page again, and Render deploys the server again if the service follows the branch (a Blueprint does). The two finish a few minutes apart, so for that long a new page can talk to an old server.
- **The database changes by itself.** The server adds new tables and columns when it starts. It never deletes any.
- **The server sleeps.** On Render's free plan it stops when nobody uses it, and the first visit after a pause takes up to a minute. The page says so while it waits.
- **Getting this project's later changes.** In a fork, use GitHub's **Sync fork** button, or `git pull` from this repository. Read what changed first: a push deploys.
- **The checks.** `just gate` runs the typecheck and the tests. The tests need `DEV_BRANCH`, a second database branch (in Neon: create a branch named `dev` and use its connection string). GitHub does not run the tests for you; it runs only the typecheck before it publishes the page.

## Deleting a class

There is no button for it yet. When someone asks, run this in Neon's **SQL Editor**, on the branch your server uses:

```sql
-- Find the class by its name; names are not unique, so look at the dates too.
SELECT id, name, created_at FROM classes WHERE name = 'the name they gave you';

-- Delete it. Its room, its resources, the people in the room and everything said there go with it.
DELETE FROM classes WHERE id = 'the id from the line above';
```

What was already sent to the AI service to write earlier answers is not in your hands; see OpenRouter's and the model company's own terms for how long they keep it.

## When something does not work

| What you see | What to check |
|---|---|
| The GitHub run fails at "The server's address must be set" | The repository variable `SERVER_URL` (step 5) |
| The page loads but says it cannot connect, or "Reconnecting…" forever | `ALLOWED_ORIGINS` on Render must be exactly `https://<your-name>.github.io`; `SERVER_URL` must be the Render address with no slash at the end. After changing `SERVER_URL`, run the workflow again: the address is built into the page. |
| The first visit takes a minute | The free server was asleep. Later visits are quick. |
| "That start code isn't right" | `START_CODE` on Render |
| "The TA is resting right now" | The TA is switched off on the owner page, or the server has no `OPENROUTER_KEY` |
| The TA says it cannot answer and that sending again will not help | The key is wrong or has no credit left. Render's log for the service says which. |
| The TA says it has reached today's limit | The daily limit on the owner page. It counts from midnight UTC. |
| The owner page says "Wrong admin password" | `ADMIN_TOKEN` on Render; after changing it the server restarts |

## What never goes into the repository

The database's connection string, the model key, the owner password, and anything anyone wrote in a room. They live in Render's settings and in your database. A public repository keeps every commit forever, so a secret committed once is public even after it is removed; if that happens, replace the secret at its service.
