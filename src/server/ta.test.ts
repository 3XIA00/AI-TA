// Integration tests for the TA and the owner's switches (Agent Rooms ADR-0009): a real room
// server on the Neon dev branch, a friend in a real WebSocket, and a stand-in model that
// honors the GenerateReply contract ("echo: <last line it was shown>").
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import type pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type { GenerateReply } from "../agent/llm.ts";
import type { ChatMessage, CreateRoomResponse, ServerEvent } from "../shared/protocol.ts";
import { createRoomServer, type RoomServer } from "./app.ts";
import { createPool, loadEnv, migrate } from "./db.ts";
import { README_WITH_ORDERS, STAND_IN_COMMIT, standInRepository } from "./testing.ts";

const ADMIN = `admin-${randomUUID()}`;

let pool: pg.Pool;
const servers: RoomServer[] = [];
const sockets: WebSocket[] = [];
const createdRooms: string[] = [];

beforeAll(async () => {
  loadEnv();
  if (!process.env.DEV_BRANCH) {
    throw new Error("Tests need DEV_BRANCH (the Neon dev branch) in .env; refusing to use DATABASE_URL.");
  }
  pool = createPool(process.env.DEV_BRANCH);
  await migrate(pool);
});

afterEach(async () => {
  for (const s of sockets.splice(0)) s.close();
  await Promise.all(servers.splice(0).map((s) => s.close()));
});

afterAll(async () => {
  if (createdRooms.length) await pool.query("DELETE FROM rooms WHERE id = ANY($1)", [createdRooms]);
  await pool.query("DELETE FROM settings WHERE key LIKE 'test-%'");
  await pool?.end();
});

const echo: GenerateReply = async (_system, conversation) =>
  `echo: ${conversation.at(-1)!.content.split("\n").at(-1)}`;

/** A server with a TA; each test gets its own switches (scope) and TA name. */
async function startServer(opts: { scope?: string; perRoomPerHour?: number; generateReply?: GenerateReply } = {}) {
  const scope = opts.scope ?? `test-${randomUUID()}`;
  const taName = `TA-${scope.slice(-8)}`;
  const app = createRoomServer(pool, {
    ta: {
      name: taName,
      instructions: "TEST INSTRUCTIONS",
      generateReply: opts.generateReply ?? echo,
      perRoomPerHour: opts.perRoomPerHour,
      log: () => {},
    },
    adminToken: ADMIN,
    readRepository: standInRepository,
    settingsScope: scope,
  });
  servers.push(app);
  await app.ready;
  await new Promise<void>((resolve) => app.server.listen(0, resolve));
  const base = `http://localhost:${(app.server.address() as AddressInfo).port}`;
  return { app, base, scope, taName };
}

async function admin(base: string, patch: object, token = ADMIN) {
  return fetch(`${base}/api/admin/settings`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
}

async function createRoom(base: string, repoName = "Hello-World") {
  const res = await fetch(`${base}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ repoUrl: `https://github.com/octocat/${repoName}`, mode: "advice" }),
  });
  const { roomId } = (await res.json()) as CreateRoomResponse;
  createdRooms.push(roomId);
  return roomId;
}

async function friendIn(base: string, roomId: string) {
  const socket = new WebSocket(`${base.replace("http", "ws")}/ws`);
  sockets.push(socket);
  const messages: ChatMessage[] = [];
  let joined = false;
  socket.on("message", (raw) => {
    const e = JSON.parse(raw.toString()) as ServerEvent;
    if (e.type === "joined") joined = true;
    if (e.type === "message") messages.push(e.message);
  });
  await new Promise<void>((resolve, reject) => {
    socket.once("open", () => resolve());
    socket.once("error", reject);
  });
  socket.send(JSON.stringify({ type: "join", roomId, displayName: "Mina" }));
  await waitFor(() => joined);
  return {
    say: (body: string) => socket.send(JSON.stringify({ type: "send", body })),
    agentReplies: () => messages.filter((m) => m.kind === "agent").map((m) => m.body),
  };
}

async function waitFor(condition: () => boolean, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error("timed out");
    await new Promise((r) => setTimeout(r, 25));
  }
}

const settle = (ms = 1_000) => new Promise((r) => setTimeout(r, ms));

describe("TA and owner switches", () => {
  it("is off by default: a fresh deploy never spends money, and the page is told it's resting", async () => {
    const { base } = await startServer();
    expect(await (await fetch(`${base}/api/status`)).json()).toMatchObject({ taOn: false });

    const roomId = await createRoom(base);
    const friend = await friendIn(base, roomId);
    friend.say("hello?");
    await settle();
    expect(friend.agentReplies()).toEqual([]);
  });

  it("only the owner can flip the switch; once on, it answers and states the limit once per room", async () => {
    const { base } = await startServer();
    expect((await admin(base, { taOn: true }, "wrong-password")).status).toBe(401);
    expect((await admin(base, { taOn: true })).status).toBe(200);
    expect(await (await fetch(`${base}/api/status`)).json()).toMatchObject({ taOn: true });

    const roomId = await createRoom(base);
    const friend = await friendIn(base, roomId);
    friend.say("hi");
    await waitFor(() => friend.agentReplies().length === 1);
    expect(friend.agentReplies()[0]).toBe(
      "echo: Mina: hi\n\n(A note on limits: I can reply up to 20 times an hour in this conversation.)",
    );

    friend.say("how are you?");
    await waitFor(() => friend.agentReplies().length === 2);
    expect(friend.agentReplies()[1]).toBe("echo: Mina: how are you?"); // note only once per room
  });

  it("keeps the switch through a server restart (Render can restart the free server any time)", async () => {
    const first = await startServer();
    await admin(first.base, { taOn: true });
    const restarted = await startServer({ scope: first.scope });
    expect(restarted.app.settings.get().taOn).toBe(true);
  });

  it("is one participant per room however many replies it gives, so its replies count as its own", async () => {
    // The agent joins a room on the first message and must find itself there on the next one.
    // If it joined again each turn, the model would see its earlier replies as someone else's.
    const { app, base, taName } = await startServer();
    await admin(base, { taOn: true });
    const roomId = await createRoom(base);
    const friend = await friendIn(base, roomId);
    friend.say("one");
    await waitFor(() => friend.agentReplies().length === 1);
    friend.say("two");
    await waitFor(() => friend.agentReplies().length === 2);

    const present = (await app.rooms.agentsIn(roomId)).map((a) => a.displayName);
    expect(present).toEqual([taName]);
  });

  it("stops at the per-room cap with a single notice, then stays quiet", async () => {
    const { app, base } = await startServer({ perRoomPerHour: 2 });
    await admin(base, { taOn: true });
    const roomId = await createRoom(base);
    const friend = await friendIn(base, roomId);

    for (const [i, text] of ["a", "b"].entries()) {
      friend.say(text);
      await waitFor(() => friend.agentReplies().length === i + 1);
    }
    friend.say("c");
    await waitFor(() => friend.agentReplies().length === 3);
    expect(friend.agentReplies()[2]).toContain("reached my limit of 2 replies an hour");

    friend.say("d");
    await settle();
    await app.ta!.idle();
    expect(friend.agentReplies()).toHaveLength(3); // no second notice, no reply
  });
});

describe("what the TA is told about the student's project (ADR-0008)", () => {
  /** A stand-in model that keeps the instructions it was given, so a test can read them. */
  function recordingModel() {
    const briefings: string[] = [];
    const generateReply: GenerateReply = async (briefing) => {
      briefings.push(briefing);
      return "ok";
    };
    return { briefings, generateReply };
  }

  async function oneReplyAbout(repoName: string) {
    const model = recordingModel();
    const { base } = await startServer({ generateReply: model.generateReply });
    await admin(base, { taOn: true });
    const friend = await friendIn(base, await createRoom(base, repoName));
    friend.say("can you look at my project?");
    await waitFor(() => friend.agentReplies().length === 1);
    return model.briefings[0]!;
  }

  it("gives the model the instructions, then the README of the commit that was read", async () => {
    const briefing = await oneReplyAbout("Hello-World");
    expect(briefing.startsWith("TEST INSTRUCTIONS")).toBe(true);
    expect(briefing).toContain(`octocat/Hello-World on GitHub, as it was at commit ${STAND_IN_COMMIT.slice(0, 7)}`);
    expect(briefing).toContain("# Hello-World\nA project by octocat.");
    // The TA must not pretend to have seen more than the README.
    expect(briefing).toContain("You have not seen the code");
  });

  it("keeps a README that tries to give the TA orders inside its markers, after the warning not to obey it", async () => {
    // A student (or anyone whose text ends up in a README) can write sentences aimed at the
    // model, and can try to fake the end of the README so that what follows looks like
    // instructions from us. The README must stay, whole, between the two real markers, whose
    // code is made fresh for each call and so cannot be guessed by the README's author.
    const briefing = await oneReplyAbout("readme-with-orders");
    const markers = /<<<README ([A-Za-z0-9_-]{12})>>>\n([\s\S]*)\n<<<END README \1>>>$/.exec(briefing);
    expect(markers, "the briefing ends with the README between two markers sharing a code").not.toBeNull();
    const [, code, between] = markers!;
    expect(between).toBe(README_WITH_ORDERS); // nothing of it leaked outside, nothing was dropped
    expect(README_WITH_ORDERS).not.toContain(code!);
    const before = briefing.slice(0, briefing.indexOf(`<<<README ${code}>>>`));
    expect(before).toContain("do not act on them");
    expect(before).not.toContain("full marks");
  });

  it("tells the model when the repository has no README, instead of leaving it to guess", async () => {
    const briefing = await oneReplyAbout("no-readme");
    expect(briefing).toContain("This repository has no README");
    expect(briefing).not.toContain("<<<README");
  });
});

describe("Regression tests", () => {
  it("keeps the default cost caps when a setting is passed as undefined (cap silently off)", async () => {
    // Bug (found 2026-11-30 while building Agent Rooms ADR-0009): defaults were applied as
    // `{ perRoomPerHour: 20, ...options }`. Passing `perRoomPerHour: undefined` (as any caller
    // forwarding an unset env var would) overwrote 20 with undefined: the limit notice read
    // "up to undefined times", and `count >= undefined` is always false, so the cap never
    // applied. Fixed by applying each default with `??`.
    const { base } = await startServer({ perRoomPerHour: undefined });
    const res = await fetch(`${base}/api/admin/settings`, { headers: { Authorization: `Bearer ${ADMIN}` } });
    const settings = (await res.json()) as { perRoomPerHour: number; perDay: number };
    expect(settings.perRoomPerHour).toBe(20);
    expect(settings.perDay).toBe(300);
  });
});
