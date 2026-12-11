// Start the room server.
//   development: `npm run dev:server` (tsx watch, reloads on save)
//   production:  `npm start` = `node src/server/index.ts` (Node's built-in TypeScript support,
//                Agent Rooms ADR-0007), so no TypeScript-only runtime syntax in src/server,
//                src/agent or src/shared
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
//
// Environment (.env locally, Render's settings in production):
//   DEV_BRANCH / DATABASE_URL  which database (see db.ts)
//   PORT                       set by Render; else SERVER_PORT; else 3001
//   ALLOWED_ORIGINS            comma-separated web origins allowed to use this server,
//                              e.g. https://3xia00.github.io (default http://localhost:5173)
//   OPENROUTER_KEY             enables the in-server agent; unset = rooms have people only
//   AGENT_NAME                 the in-server agent's display name (default "TA")
//   AGENT_MODEL                the model that answers until the owner chooses a default on
//                              the owner page (default in src/agent/llm.ts; ADR-0015)
//   AGENT_DECISION_MODEL       the small model asked, in a room with several people, whether
//                              the TA should answer (default in src/agent/llm.ts; ADR-0010)
//   DAILY_DOLLARS              the TA stops for the day once its model calls have cost this
//                              many US dollars (default 2; ADR-0011)
//   ADMIN_TOKEN                password for the owner's page (#/admin); unset = disabled
//   GITHUB_TOKEN               optional; raises GitHub's limit on reading repositories from
//                              60 requests an hour to 5,000. Needs no permissions at all.
//   START_CODE                 the code people must give to create a class
//                              (ADR-0008); unset = anyone can start one
import { loadInstructions } from "../agent/instructions.ts";
import { DEFAULT_DECISION_MODEL, DEFAULT_MODEL, openRouterReplier } from "../agent/llm.ts";
import { createRoomServer, DEFAULT_ALLOWED_ORIGINS } from "./app.ts";
import { createPool, loadEnv, migrate } from "./db.ts";
import { githubReader } from "./github.ts";
import { SpendingLedger } from "./spending.ts";

loadEnv();
const port = Number(process.env.PORT ?? process.env.SERVER_PORT ?? 3001);
const pool = createPool();
await migrate(pool);

const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(",").map((o) => o.trim()).filter(Boolean)
  : DEFAULT_ALLOWED_ORIGINS;

const openRouterKey = process.env.OPENROUTER_KEY;
const agentName = process.env.AGENT_NAME || "TA";
// The key cannot carry a spending limit at OpenRouter, so the server counts what each call
// cost and stops the TA for the day at DAILY_DOLLARS (ADR-0011).
const ledger = new SpendingLedger(pool, agentName);
const dailyDollars = Number(process.env.DAILY_DOLLARS);
const ta = openRouterKey
  ? {
      name: agentName,
      // The model that answers until the owner chooses a default on the owner page (ADR-0015).
      model: process.env.AGENT_MODEL || undefined,
      spentToday: () => ledger.today(),
      dollarsPerDay: Number.isFinite(dailyDollars) && dailyDollars > 0 ? dailyDollars : undefined,
      // What is different about this page, then the vibe-learn method (ADR-0010, step L3).
      instructions: await loadInstructions(agentName),
      generateReply: openRouterReplier({
        apiKey: openRouterKey,
        model: process.env.AGENT_MODEL || undefined,
        effort: "medium", // as in the model trial (ADR-0011)
        // Room for the thinking, the text and one drawing. The trial's largest whole drawing
        // was about 6,400 characters (ADR-0013); at 3,000 tokens a drawing would be cut off.
        maxTokens: 8000,
        timeoutMs: 120_000,
        onUsage: (usage) => ledger.record("reply", usage),
      }),
      // One word is wanted; the rest of the room is for a model that thinks before it answers.
      decideReply: openRouterReplier({
        apiKey: openRouterKey,
        model: process.env.AGENT_DECISION_MODEL || DEFAULT_DECISION_MODEL,
        maxTokens: 300,
        timeoutMs: 20_000,
        onUsage: (usage) => ledger.record("decision", usage),
      }),
    }
  : undefined;

const app = createRoomServer(pool, {
  allowedOrigins,
  ta,
  adminToken: process.env.ADMIN_TOKEN,
  startCode: process.env.START_CODE,
  readRepository: githubReader({ token: process.env.GITHUB_TOKEN || undefined }),
});
await app.ready;
app.server.listen(port, () => {
  console.log(`room server listening on port ${port} (WebSocket at /ws)`);
  console.log(`pages allowed from: ${allowedOrigins.join(", ")}`);
  console.log(
    ta
      ? `in-server agent "${agentName}" available (default model ${app.ta!.models.defaultModel}, ${app.ta!.models.offered.length} offered; stops at $${app.ta!.limits.dollarsPerDay} a day); switch is ${app.settings.get().taOn ? "ON" : "OFF"}`
      : "in-server agent disabled (set OPENROUTER_KEY)",
  );
  console.log(process.env.ADMIN_TOKEN ? "owner page enabled" : "owner page disabled (set ADMIN_TOKEN)");
  console.log(
    process.env.START_CODE?.trim()
      ? "creating a class needs the start code"
      : "WARNING: no START_CODE set, so anyone who can reach this server can create a class. Fine on your own machine; set START_CODE before this is public.",
  );
});
