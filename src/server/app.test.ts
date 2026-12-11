// Integration tests for the room server: a real HTTP + WebSocket server on a random port,
// real `ws` clients, and the real Postgres in DEV_BRANCH — the Neon `dev` branch
// (Agent Rooms ADR-0004 QST-TEST-DB = B). Every room a test creates is deleted afterwards.
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type pg from "pg";
import type { ClientEvent, CreateRoomResponse, ServerEvent } from "../shared/protocol.ts";
import { createRoomServer, type RoomServer } from "./app.ts";
import { createPool, loadEnv, migrate, MIGRATION_SQL } from "./db.ts";
import { STAND_IN_COMMIT, standInRepository } from "./testing.ts";

/** Stands in for https://3xia00.github.io, the GitHub Pages site (Agent Rooms ADR-0007). */
const PAGES_ORIGIN = "https://pages.example";

let pool: pg.Pool;
let app: RoomServer;
let baseUrl: string;
const createdRooms: string[] = [];

beforeAll(async () => {
  loadEnv();
  // Tests write rows, so they must never fall back to DATABASE_URL (the main branch, where
  // friends' real chats will live from M4 on).
  if (!process.env.DEV_BRANCH) {
    throw new Error("Tests need DEV_BRANCH (the Neon dev branch) in .env; refusing to use DATABASE_URL.");
  }
  pool = createPool(process.env.DEV_BRANCH);
  await migrate(pool);
  app = createRoomServer(pool, { allowedOrigins: [PAGES_ORIGIN], readRepository: standInRepository });
  await new Promise<void>((resolve) => app.server.listen(0, resolve));
  baseUrl = `localhost:${(app.server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await app?.close();
  if (createdRooms.length) {
    await pool.query("DELETE FROM rooms WHERE id = ANY($1)", [createdRooms]);
  }
  await pool?.end();
});

/** A real public repository's address. Nothing is fetched from it in these tests. */
const REPO_LINK = "https://github.com/octocat/Hello-World";

/** What the start form sends: a JSON request to start a conversation. */
function startRequest(base: string, body: object, headers: Record<string, string> = {}) {
  return fetch(`http://${base}/api/rooms`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function createRoom(): Promise<string> {
  const res = await startRequest(baseUrl, { repoUrl: REPO_LINK, mode: "advice" });
  expect(res.status).toBe(201);
  const { roomId } = (await res.json()) as CreateRoomResponse;
  createdRooms.push(roomId);
  return roomId;
}

/** A browser-tab stand-in: sends ClientEvents, lets the test await specific ServerEvents. */
class TestClient {
  readonly #socket: WebSocket;
  readonly #received: ServerEvent[] = [];
  readonly #waiters: Array<() => void> = [];

  private constructor(socket: WebSocket) {
    this.#socket = socket;
    socket.on("message", (raw) => {
      this.#received.push(JSON.parse(raw.toString()) as ServerEvent);
      for (const wake of this.#waiters.splice(0)) wake();
    });
  }

  static async connect(): Promise<TestClient> {
    const socket = new WebSocket(`ws://${baseUrl}/ws`);
    await new Promise<void>((resolve, reject) => {
      socket.once("open", () => resolve());
      socket.once("error", reject);
    });
    return new TestClient(socket);
  }

  send(event: ClientEvent) {
    this.#socket.send(JSON.stringify(event));
  }

  /** Wait for (and consume) the next received event of the given type. */
  async next<T extends ServerEvent["type"]>(
    type: T,
    timeoutMs = 10_000,
  ): Promise<Extract<ServerEvent, { type: T }>> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const i = this.#received.findIndex((e) => e.type === type);
      if (i >= 0) return this.#received.splice(i, 1)[0] as Extract<ServerEvent, { type: T }>;
      const left = deadline - Date.now();
      if (left <= 0) throw new Error(`timed out waiting for "${type}"`);
      await new Promise<void>((resolve) => {
        this.#waiters.push(resolve);
        setTimeout(resolve, left);
      });
    }
  }

  /** Everything received so far that hasn't been consumed by next(). */
  pending(): ServerEvent[] {
    return [...this.#received];
  }

  close() {
    this.#socket.close();
  }
}

async function join(roomId: string, displayName: string) {
  const client = await TestClient.connect();
  client.send({ type: "join", roomId, displayName });
  const joined = await client.next("joined");
  return { client, joined };
}

describe("room server", () => {
  it("delivers a message to everyone in the room, stores it, and shows it to later joiners", async () => {
    const roomId = await createRoom();
    const alice = await join(roomId, "Alice");
    const bob = await join(roomId, "Bob");

    alice.client.send({ type: "send", body: "hi Bob!" });

    const atBob = await bob.client.next("message");
    expect(atBob.message).toMatchObject({
      body: "hi Bob!",
      displayName: "Alice",
      kind: "human",
      participantId: alice.joined.participant.id,
    });
    // The sender sees their own message come back too — that's how their UI shows it.
    expect((await alice.client.next("message")).message.id).toBe(atBob.message.id);

    // Someone opening the link later sees the conversation so far.
    const carol = await join(roomId, "Carol");
    expect(carol.joined.history.map((m) => m.body)).toEqual(["hi Bob!"]);

    for (const c of [alice, bob, carol]) c.client.close();
  });

  it("keeps rooms private: a message in one room never reaches another room", async () => {
    // Phase 1 gives each friend their own 1:1 room with the agent (Agent Rooms ADR-0003); a leak
    // between rooms would show one friend another friend's private conversation.
    const [roomA, roomB] = [await createRoom(), await createRoom()];
    const alice = await join(roomA, "Alice");
    const bob = await join(roomB, "Bob");

    alice.client.send({ type: "send", body: "for room A only" });
    await alice.client.next("message"); // delivered and stored in room A

    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(bob.client.pending()).toEqual([]);
    const late = await join(roomB, "Late");
    expect(late.joined.history).toEqual([]);

    for (const c of [alice, bob, late]) c.client.close();
  });

  it("accepts a message sent right behind `join`, without waiting for `joined`", async () => {
    // M3's agent client may pipeline join + send. Events from one socket are handled in
    // order, so the send must wait for the join instead of failing as "not joined".
    const roomId = await createRoom();
    const client = await TestClient.connect();
    client.send({ type: "join", roomId, displayName: "Eager" });
    client.send({ type: "send", body: "first words" });

    await client.next("joined");
    expect((await client.next("message")).message.body).toBe("first words");
    expect(client.pending().filter((e) => e.type === "error")).toEqual([]);
    client.close();
  });

  it("tells a visitor with a wrong link that the conversation doesn't exist", async () => {
    const client = await TestClient.connect();
    client.send({ type: "join", roomId: "no-such-room", displayName: "Lost" });
    expect((await client.next("error")).error).toBe(
      "This conversation doesn't exist. Check the link, or start a new one.",
    );
    client.close();
  });
});

describe("starting a conversation about a repository (ADR-0008)", () => {
  it("tells whoever joins which repository the conversation is about", async () => {
    const roomId = await createRoom();
    const { joined } = await join(roomId, "Mina");
    expect(joined.room).toMatchObject({
      repo: { owner: "octocat", name: "Hello-World" },
      mode: "advice",
      // Which version the TA read, so the student can see whether it is their latest work.
      snapshot: { commit: STAND_IN_COMMIT, hasReadme: true, readmeTruncated: false },
    });
    // The README's text is for the TA, not for the page.
    expect(JSON.stringify(joined)).not.toContain("A project by octocat");
  });

  it("refuses a repository GitHub does not show us (missing or private), says what to do, and stores nothing", async () => {
    const res = await startRequest(baseUrl, {
      repoUrl: "https://github.com/octocat/private-or-missing",
      mode: "advice",
    });
    expect(res.status).toBe(400);
    expect(((await res.json()) as { error: string }).error).toContain("make it public");
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM rooms WHERE repo_name = 'private-or-missing'");
    expect(rows[0].n).toBe(0);
  });

  it("when GitHub is limiting the server, says to try again later instead of blaming the link", async () => {
    const res = await startRequest(baseUrl, {
      repoUrl: "https://github.com/octocat/github-is-limiting-us",
      mode: "advice",
    });
    expect(res.status).toBe(503);
    expect(((await res.json()) as { error: string }).error).toContain("Try again in a few minutes");
  });

  it("starts a conversation about a repository with no README, and says so", async () => {
    const res = await startRequest(baseUrl, { repoUrl: "https://github.com/octocat/no-readme", mode: "advice" });
    expect(res.status).toBe(201);
    const { roomId } = (await res.json()) as CreateRoomResponse;
    createdRooms.push(roomId);
    const { joined } = await join(roomId, "Mina");
    expect(joined.room.snapshot).toMatchObject({ hasReadme: false });
  });

  it("refuses a link that is not a GitHub repository, and says what a good one looks like", async () => {
    for (const repoUrl of ["https://gitlab.com/someone/project", "my final project", "https://github.com/someone"]) {
      const res = await startRequest(baseUrl, { repoUrl, mode: "advice" });
      expect(res.status, repoUrl).toBe(400);
      expect(((await res.json()) as { error: string }).error).toContain("https://github.com/your-name/your-project");
    }
  });

  it("does not start a review conversation yet: that mode is not built", async () => {
    // Without this, a hand-made request could create a conversation marked "review" that
    // then behaves as advice, and later be mistaken for a real review.
    const res = await startRequest(baseUrl, { repoUrl: REPO_LINK, mode: "review" });
    expect(res.status).toBe(400);
  });

  it("with a start code set, starts a conversation only for someone who has the code", async () => {
    const guarded = createRoomServer(pool, { startCode: "lumbroso-demo-7", readRepository: standInRepository });
    await new Promise<void>((resolve) => guarded.server.listen(0, resolve));
    const base = `localhost:${(guarded.server.address() as AddressInfo).port}`;
    try {
      // The page learns that a code is needed, never what it is.
      expect(await (await fetch(`http://${base}/api/status`)).json()).toEqual({
        demoAgent: false,
        startCodeRequired: true,
      });

      // A repository name no other test uses, so the count below is this test's alone.
      const repoName = `start-code-${randomUUID().slice(0, 8)}`;
      const repoUrl = `https://github.com/octocat/${repoName}`;
      const stored = async () =>
        (await pool.query("SELECT count(*)::int AS n FROM rooms WHERE repo_name = $1", [repoName])).rows[0].n;
      for (const startCode of [undefined, "", "wrong", "lumbroso-demo-70", "LUMBROSO-DEMO-7"]) {
        const res = await startRequest(base, { repoUrl, mode: "advice", startCode });
        expect(res.status, String(startCode)).toBe(403);
      }
      // A refusal stores nothing.
      expect(await stored()).toBe(0);

      const ok = await startRequest(base, { repoUrl, mode: "advice", startCode: " lumbroso-demo-7 " });
      expect(ok.status).toBe(201); // spaces around a pasted code are forgiven
      createdRooms.push(((await ok.json()) as CreateRoomResponse).roomId);
    } finally {
      await guarded.close();
    }
  });

  it("with no start code set, says so, and anyone can start (local development)", async () => {
    expect(await (await fetch(`http://${baseUrl}/api/status`)).json()).toEqual({
      demoAgent: false,
      startCodeRequired: false,
    });
  });
});

describe("resuming an identity (Agent Rooms ADR-0008)", () => {
  it("continues as the same participant when a page rejoins with its id, without adding a row", async () => {
    const roomId = await createRoom();
    const first = await TestClient.connect();
    first.send({ type: "join", roomId, displayName: "Mina" });
    const { participant } = await first.next("joined");
    first.close();

    const again = await TestClient.connect();
    again.send({ type: "join", roomId, displayName: "Mina", participantId: participant.id });
    expect((await again.next("joined")).participant.id).toBe(participant.id);
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM participants WHERE room_id = $1", [roomId]);
    expect(rows[0].n).toBe(1);
    again.close();
  });

  it("won't let an id from another room take over anyone: it becomes a new participant", async () => {
    // Participant ids are as secret as room links, but a page must still never be able to
    // become someone in a room that id doesn't belong to.
    const [roomA, roomB] = [await createRoom(), await createRoom()];
    const inA = await TestClient.connect();
    inA.send({ type: "join", roomId: roomA, displayName: "Mina" });
    const { participant } = await inA.next("joined");

    const inB = await TestClient.connect();
    inB.send({ type: "join", roomId: roomB, displayName: "Stranger", participantId: participant.id });
    const joined = await inB.next("joined");
    expect(joined.participant.id).not.toBe(participant.id);
    expect(joined.participant.displayName).toBe("Stranger");
    inA.close();
    inB.close();
  });
});

describe("cross-origin use (Agent Rooms ADR-0007: page on GitHub Pages, server on Render)", () => {
  it("lets the Pages site create a room and read the answer", async () => {
    const res = await startRequest(baseUrl, { repoUrl: REPO_LINK, mode: "advice" }, { Origin: PAGES_ORIGIN });
    expect(res.status).toBe(201);
    // Without this header the browser would hide the response from the page.
    expect(res.headers.get("access-control-allow-origin")).toBe(PAGES_ORIGIN);
    createdRooms.push(((await res.json()) as CreateRoomResponse).roomId);
  });

  it("refuses other websites outright, so they can't even create junk rooms", async () => {
    // CORS alone would only hide the answer from the foreign page; the room would still be
    // created. Seen in M4's manual check before this was fixed.
    const res = await fetch(`http://${baseUrl}/api/rooms`, {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
  });

  it("accepts chat connections from the Pages site and refuses other sites' pages", async () => {
    // Browsers send Origin on WebSockets but don't enforce CORS for them; the server must.
    const roomId = await createRoom();
    const fromPages = new WebSocket(`ws://${baseUrl}/ws`, { origin: PAGES_ORIGIN });
    await new Promise<void>((resolve, reject) => {
      fromPages.once("open", () => resolve());
      fromPages.once("error", reject);
    });
    fromPages.send(JSON.stringify({ type: "join", roomId, displayName: "Friend" }));
    await new Promise<void>((resolve) => fromPages.once("message", () => resolve()));
    fromPages.close();

    const fromElsewhere = new WebSocket(`ws://${baseUrl}/ws`, { origin: "https://evil.example" });
    const status = await new Promise<number>((resolve) => {
      fromElsewhere.once("unexpected-response", (_req, res) => resolve(res.statusCode ?? 0));
      fromElsewhere.once("open", () => resolve(101));
    });
    expect(status).toBe(401);
  });
});

describe("Regression tests", () => {
  it("creates the tables once when several processes start on an empty database at the same moment", async () => {
    // Bug (found 2026-12-11, the first gate run on a brand-new Neon branch): three test files
    // each called migrate() at once on a database with no tables, and one died with
    //   duplicate key value violates unique constraint "pg_type_typname_nsp_index"
    // CREATE TABLE IF NOT EXISTS is not safe against itself: two sessions can both see "no
    // such table" and both create it. The same would hit two servers starting together on a
    // fresh database. Fixed by taking a transaction-wide advisory lock first (db.ts), so
    // concurrent migrations queue up and the later ones find the tables already there.
    //
    // The real tables exist by now, so this runs the same SQL in a scratch schema that starts
    // empty. SET LOCAL lasts for the one transaction the string runs in, which also makes it
    // work through a connection pooler.
    const schema = `migrate_race_${randomUUID().replaceAll("-", "")}`;
    await pool.query(`CREATE SCHEMA ${schema}`);
    try {
      const starters = Array.from({ length: 5 }, () =>
        pool.query(`SET LOCAL search_path TO ${schema}; ${MIGRATION_SQL}`),
      );
      const outcomes = await Promise.allSettled(starters);
      expect(outcomes.filter((o) => o.status === "rejected").map((o) => String(o.reason))).toEqual([]);
      const { rows } = await pool.query<{ table_name: string }>(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 ORDER BY table_name",
        [schema],
      );
      expect(rows.map((r) => r.table_name)).toEqual([
        "messages",
        "participants",
        "repo_snapshots",
        "rooms",
        "settings",
      ]);
    } finally {
      await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  });
});
