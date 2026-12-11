// Integration tests for the room server: a real HTTP + WebSocket server on a random port,
// real `ws` clients, and the real Postgres in DEV_BRANCH — the Neon `dev` branch
// (Agent Rooms ADR-0004 QST-TEST-DB = B). Every room a test creates is deleted afterwards.
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import type pg from "pg";
import type { ClientEvent, CreateClassResponse, NewResource, ServerEvent } from "../shared/protocol.ts";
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
  // Deleting a class deletes its room, its resources and everything said in it.
  if (createdRooms.length) {
    await pool.query("DELETE FROM classes WHERE id IN (SELECT class_id FROM rooms WHERE id = ANY($1))", [createdRooms]);
  }
  await pool?.end();
});

/** A real public repository's address. Nothing is fetched from it in these tests. */
const REPO_LINK = "https://github.com/octocat/Hello-World";

const NOTES: NewResource = {
  kind: "text",
  title: "Lecture 4 notes",
  text: "A router forwards packets by longest-prefix match.",
};

/** What the "create a class" form sends. */
function createRequest(base: string, body: object, headers: Record<string, string> = {}) {
  return fetch(`http://${base}/api/classes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

/** Make a class and return its room. By default: one pasted note. */
async function createRoom(cls: { name: string; resources: NewResource[] } = { name: "Networks", resources: [NOTES] }) {
  const res = await createRequest(baseUrl, cls);
  expect(res.status).toBe(201);
  const { roomId } = (await res.json()) as CreateClassResponse;
  createdRooms.push(roomId);
  return roomId;
}

/** How many classes with this name are stored. Tests that count use a name nobody else does. */
async function classesNamed(name: string): Promise<number> {
  return (await pool.query("SELECT count(*)::int AS n FROM classes WHERE name = $1", [name])).rows[0].n;
}

const uniqueName = (what: string) => `${what} ${randomUUID().slice(0, 8)}`;
const errorOf = async (res: Response) => ((await res.json()) as { error: string }).error;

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
    // Two classes are two rooms. A leak between them would show one class what another
    // class's people are saying.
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

  it("tells a visitor with a wrong link that the class doesn't exist", async () => {
    const client = await TestClient.connect();
    client.send({ type: "join", roomId: "no-such-room", displayName: "Lost" });
    expect((await client.next("error")).error).toBe(
      "This class doesn't exist. Check the link, or create a new class.",
    );
    client.close();
  });
});

describe("creating a class (ADR-0010, step L2)", () => {
  it("tells whoever joins the class's name and what the TA teaches from, without the text itself", async () => {
    const roomId = await createRoom({
      name: "Networks, final review",
      resources: [NOTES, { kind: "repository", url: REPO_LINK }],
    });
    const { joined } = await join(roomId, "Mina");
    expect(joined.room.class).toMatchObject({
      name: "Networks, final review",
      resources: [
        { kind: "text", title: "Lecture 4 notes", chars: NOTES.kind === "text" ? NOTES.text.length : 0, source: null },
        {
          kind: "repository",
          title: "octocat/Hello-World (README)",
          // The exact version the server read, so anyone can see what the TA was given.
          source: `https://github.com/octocat/Hello-World/tree/${STAND_IN_COMMIT}`,
        },
      ],
    });
    // The resources' text is for the TA, not for the page.
    expect(JSON.stringify(joined)).not.toContain("longest-prefix");
    expect(JSON.stringify(joined)).not.toContain("A project by octocat");
  });

  it("makes a class with no resources: a class can start empty", async () => {
    const roomId = await createRoom({ name: "Things I am curious about", resources: [] });
    const { joined } = await join(roomId, "Mina");
    expect(joined.room.class).toMatchObject({ name: "Things I am curious about", resources: [] });
  });

  it("refuses a class without a name, a pasted text without a title, and a pasted text that is empty", async () => {
    const name = uniqueName("Refused");
    for (const [body, reason] of [
      [{ name: "   ", resources: [] }, "Give the class a name"],
      [{ name, resources: [{ kind: "text", title: " ", text: "some notes" }] }, "Give each pasted text a title"],
      [{ name, resources: [{ kind: "text", title: "Week 2", text: "  \n " }] }, 'The resource "Week 2" is empty'],
    ] as const) {
      const res = await createRequest(baseUrl, body);
      expect(res.status, reason).toBe(400);
      expect(await errorOf(res)).toContain(reason);
    }
    expect(await classesNamed(name)).toBe(0);
  });

  it("refuses resources that together are more than a class can hold, names the largest, and stores nothing", async () => {
    // Everything in a class is given to the TA on every reply, so the total is what bounds
    // the cost of a reply. Two resources that each fit can be too much together.
    const name = uniqueName("Too much");
    const res = await createRequest(baseUrl, {
      name,
      resources: [
        { kind: "text", title: "Chapter 1", text: "a".repeat(25_000) },
        { kind: "text", title: "Chapter 2", text: "b".repeat(35_001) },
      ],
    });
    expect(res.status).toBe(400);
    const error = await errorOf(res);
    expect(error).toContain("60,001 characters in all");
    expect(error).toContain("a class can hold 60,000");
    expect(error).toContain('"Chapter 2" (35,001)');
    expect(await classesNamed(name)).toBe(0);
  });

  it("counts a repository's README against what a class can hold", async () => {
    const name = uniqueName("README too long");
    const res = await createRequest(baseUrl, {
      name,
      resources: [
        { kind: "text", title: "Chapter 1", text: "a".repeat(30_001) },
        { kind: "repository", url: "https://github.com/octocat/very-long-readme" },
      ],
    });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toContain("60,001 characters in all");
    expect(await classesNamed(name)).toBe(0);
  });

  it("refuses a repository GitHub does not show us (missing or private), says what to do, and stores nothing", async () => {
    const name = uniqueName("Private repo");
    const res = await createRequest(baseUrl, {
      name,
      resources: [NOTES, { kind: "repository", url: "https://github.com/octocat/private-or-missing" }],
    });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toContain("make it public");
    expect(await classesNamed(name)).toBe(0);
  });

  it("when GitHub is limiting the server, says to try again later instead of blaming the link", async () => {
    const res = await createRequest(baseUrl, {
      name: "Networks",
      resources: [{ kind: "repository", url: "https://github.com/octocat/github-is-limiting-us" }],
    });
    expect(res.status).toBe(503);
    expect(await errorOf(res)).toContain("Try again in a few minutes");
  });

  it("refuses a repository with no README, because there is nothing in it for the TA to read", async () => {
    const res = await createRequest(baseUrl, {
      name: "Networks",
      resources: [{ kind: "repository", url: "https://github.com/octocat/no-readme" }],
    });
    expect(res.status).toBe(400);
    expect(await errorOf(res)).toContain("octocat/no-readme has no README");
  });

  it("refuses a link that is not a GitHub repository, and says what a good one looks like", async () => {
    for (const url of ["https://gitlab.com/someone/project", "my final project", "https://github.com/someone"]) {
      const res = await createRequest(baseUrl, { name: "Networks", resources: [{ kind: "repository", url }] });
      expect(res.status, url).toBe(400);
      expect(await errorOf(res)).toContain("https://github.com/your-name/your-project");
    }
  });

  it("with a start code set, makes a class only for someone who has the code", async () => {
    const guarded = createRoomServer(pool, { startCode: "lumbroso-demo-7", readRepository: standInRepository });
    await new Promise<void>((resolve) => guarded.server.listen(0, resolve));
    const base = `localhost:${(guarded.server.address() as AddressInfo).port}`;
    try {
      // The page learns that a code is needed, never what it is.
      expect(await (await fetch(`http://${base}/api/status`)).json()).toEqual({
        taOn: false,
        startCodeRequired: true,
      });

      const name = uniqueName("Start code");
      for (const startCode of [undefined, "", "wrong", "lumbroso-demo-70", "LUMBROSO-DEMO-7"]) {
        const res = await createRequest(base, { name, resources: [NOTES], startCode });
        expect(res.status, String(startCode)).toBe(403);
      }
      // A refusal stores nothing.
      expect(await classesNamed(name)).toBe(0);

      const ok = await createRequest(base, { name, resources: [NOTES], startCode: " lumbroso-demo-7 " });
      expect(ok.status).toBe(201); // spaces around a pasted code are forgiven
      createdRooms.push(((await ok.json()) as CreateClassResponse).roomId);
    } finally {
      await guarded.close();
    }
  });

  it("with no start code set, says so, and anyone can make a class (local development)", async () => {
    expect(await (await fetch(`http://${baseUrl}/api/status`)).json()).toEqual({
      taOn: false,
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

// Taken from Agent Rooms with its tests (its ADR-0013).
describe("attached files (ADR-0014)", () => {
  it("delivers a .md file with the message, beyond the 4,000-character typing limit, and keeps it for later joiners", async () => {
    const roomId = await createRoom();
    const alice = await join(roomId, "Alice");
    const notes = `# Lecture 7\n\n${"TCP retransmits a segment when its timer runs out. ".repeat(300)}`; // ~15,000 characters
    alice.client.send({ type: "send", body: "here are my notes", attachment: { name: "lecture-7.md", text: notes } });

    const sent = (await alice.client.next("message")).message;
    expect(sent.body).toBe("here are my notes");
    expect(sent.attachment).toEqual({ name: "lecture-7.md", text: notes });

    const bob = await join(roomId, "Bob");
    expect(bob.joined.history.at(-1)?.attachment).toEqual({ name: "lecture-7.md", text: notes });

    // A file alone, with no typed text, is a message too.
    alice.client.send({ type: "send", body: "", attachment: { name: "notes.txt", text: "just the file" } });
    expect((await alice.client.next("message")).message.attachment?.name).toBe("notes.txt");
    for (const c of [alice, bob]) c.client.close();
  });

  it("refuses what is not a small plain-text file, whatever the page allowed", async () => {
    // The page checks too, but anyone can send the server anything.
    const roomId = await createRoom();
    const alice = await join(roomId, "Alice");
    const tries: Array<[{ name: string; text: string }, string]> = [
      [{ name: "slides.pdf", text: "%PDF-1.7" }, "Only .txt and .md files can be attached."],
      [{ name: "huge.txt", text: "x".repeat(100_001) }, "Files can be at most 100,000 characters."],
      [{ name: "photo.txt", text: "\u0000\u0001binary" }, "That file doesn't look like plain text."],
      [{ name: "empty.md", text: "  \n" }, "That file is empty."],
    ];
    for (const [attachment, error] of tries) {
      alice.client.send({ type: "send", body: "look", attachment });
      expect((await alice.client.next("error")).error).toBe(error);
    }
    const count = await pool.query("SELECT count(*)::int AS n FROM messages WHERE room_id = $1", [roomId]);
    expect(count.rows[0].n).toBe(0);
    alice.client.close();
  });
});

describe("cross-origin use (Agent Rooms ADR-0007: page on GitHub Pages, server on Render)", () => {
  it("lets the Pages site create a class and read the answer", async () => {
    const res = await createRequest(baseUrl, { name: "Networks", resources: [NOTES] }, { Origin: PAGES_ORIGIN });
    expect(res.status).toBe(201);
    // Without this header the browser would hide the response from the page.
    expect(res.headers.get("access-control-allow-origin")).toBe(PAGES_ORIGIN);
    createdRooms.push(((await res.json()) as CreateClassResponse).roomId);
  });

  it("refuses other websites outright, so they can't even create junk classes", async () => {
    // CORS alone would only hide the answer from the foreign page; the class would still be
    // created. Seen in M4's manual check before this was fixed.
    const res = await fetch(`http://${baseUrl}/api/classes`, {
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
        "classes",
        "messages",
        "model_calls",
        "participants",
        "resources",
        "rooms",
        "settings",
      ]);
    } finally {
      await pool.query(`DROP SCHEMA ${schema} CASCADE`);
    }
  });

  it("stores long notes written in Chinese exactly as they were pasted", async () => {
    // Bug (found 2026-12-11 while building classes, ADR-0010 step L2): the server read a
    // request body by adding each arriving piece to a string. A long body arrives in several
    // pieces, cut at arbitrary bytes, and a Chinese character is three bytes: a character
    // cut in two became two "unknown character" marks. Short requests (all there were until
    // now) arrive in one piece, so nothing showed it. A learner pasting a lecture's notes in
    // Chinese would have had them silently damaged before the TA ever read them.
    // Fixed in app.ts: the pieces are joined as bytes and decoded once.
    //
    // 45,000 characters is 135,000 bytes of text: several pieces. Lines of different
    // lengths, so that a cut cannot keep landing between characters by luck.
    const line = (i: number) => `第${i}讲：路由器按最长前缀匹配转发分组。${"细节".repeat(i % 7)}`;
    let notes = "";
    for (let i = 1; notes.length < 45_000; i++) notes += `${line(i)}\n`;
    notes = notes.trim();

    const roomId = await createRoom({ name: "计算机网络", resources: [{ kind: "text", title: "讲义", text: notes }] });
    const material = await app.rooms.classMaterial(roomId);
    expect(material?.name).toBe("计算机网络");
    expect(material?.resources[0]?.body.includes("�"), "no character was replaced by the unknown-character mark").toBe(false);
    expect(material?.resources[0]?.body).toBe(notes);
  });
});
