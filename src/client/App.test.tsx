// @vitest-environment jsdom
//
// End-to-end tests of the chat page: the real React app rendered in jsdom, talking over a real
// WebSocket to a real room server backed by the Neon dev branch (Agent Rooms ADR-0004 QST-TEST-DB).
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { StrictMode } from "react";
import NodeWebSocket from "ws";
import type pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { CreateClassResponse } from "../shared/protocol.ts";
import { createRoomServer, type RoomServer } from "../server/app.ts";
import { createPool, loadEnv, migrate } from "../server/db.ts";
import { standInRepository } from "../server/testing.ts";
import { App, roomIdFromHash } from "./App.tsx";

declare const jsdom: { reconfigure(options: { url: string }): void };

const ADMIN = `admin-${randomUUID()}`;

let pool: pg.Pool;
let app: RoomServer;
let port: number;
const createdRooms: string[] = [];

beforeAll(async () => {
  // Two jsdom gaps, filled to behave like a real browser:
  // - jsdom doesn't implement scrolling. The stand-in returns a Promise *because current Chrome
  //   does*. An earlier no-op returning undefined encoded the very assumption that caused the
  //   M1 blank page, and so hid it (see Regression tests below).
  // - jsdom's own WebSocket breaks under Vitest ("The "event" argument must be an instance of
  //   Event"), so the page uses the `ws` client, which speaks the same browser-style API
  //   (onopen / onmessage with event.data / send / close) over a real socket.
  Element.prototype.scrollIntoView = function scrollIntoView() {
    return Promise.resolve();
  } as unknown as Element["scrollIntoView"];
  globalThis.WebSocket = NodeWebSocket as unknown as typeof WebSocket;
  // - The page calls fetch("/api/…") with a relative URL. A browser resolves that against the
  //   page's address; the Node fetch jsdom exposes throws instead, so the page's fetches
  //   silently failed in tests. Resolve relative URLs like a browser does.
  const nodeFetch = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    nodeFetch(typeof input === "string" && input.startsWith("/") ? new URL(input, location.href).href : input, init)
  ) as typeof fetch;
  loadEnv();
  if (!process.env.DEV_BRANCH) {
    throw new Error("Tests need DEV_BRANCH (the Neon dev branch) in .env; refusing to use DATABASE_URL.");
  }
  pool = createPool(process.env.DEV_BRANCH);
  await migrate(pool);
  await startApp(0);
  port = (app.server.address() as AddressInfo).port;
});

// Own settings scope, so the local dev server's owner settings in this database don't leak
// into the tests. An in-server agent exists (off by default) so the "resting" note can be
// tested; its stand-in model keeps the GenerateReply contract.
const SERVER_OPTIONS = {
  settingsScope: `test-${randomUUID()}`,
  readRepository: standInRepository,
  adminToken: ADMIN,
  ta: {
    name: `PageTA-${randomUUID().slice(0, 8)}`,
    instructions: "TEST INSTRUCTIONS",
    generateReply: async (_s: string, c: Array<{ content: string }>) => `echo: ${c.at(-1)!.content}`,
    quietMs: 20, // the TA waits for a quiet moment before answering; short here so tests are quick
    spentToday: async () => 0, // this server counts spending, so the owner page shows the daily limit
    log: () => {},
  },
};

/** Start (or, after a simulated restart, re-start) the room server on a port. */
async function startApp(onPort: number) {
  app = createRoomServer(pool, SERVER_OPTIONS);
  await app.ready;
  await new Promise<void>((resolve) => app.server.listen(onPort, resolve));
}

afterEach(() => cleanup());

afterAll(async () => {
  await app?.close();
  // Deleting a class deletes its room, its resources and everything said in it.
  if (createdRooms.length) {
    await pool.query("DELETE FROM classes WHERE id IN (SELECT class_id FROM rooms WHERE id = ANY($1))", [createdRooms]);
  }
  await pool?.end();
});

async function openRoomPage(): Promise<string> {
  const res = await fetch(`http://localhost:${port}/api/classes`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Networks, final review",
      resources: [{ kind: "text", title: "Lecture 4 notes", text: "A router forwards packets by longest-prefix match." }],
    }),
  });
  const { roomId } = (await res.json()) as CreateClassResponse;
  createdRooms.push(roomId);
  // The page is "served" from the test server's origin, so its WebSocket finds /ws there.
  // Room links are hash routes (Agent Rooms ADR-0007), exactly as GitHub Pages will serve them.
  jsdom.reconfigure({ url: `http://localhost:${port}/#/r/${roomId}` });
  return roomId;
}

describe("chat page", () => {
  it("shows the chat after a visitor enters a name and joins, and sends a message", async () => {
    await openRoomPage();
    // StrictMode exactly as main.tsx renders it: React mounts, unmounts, and remounts every
    // effect in development, so the page opens (and closes) an extra WebSocket.
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );

    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "3XIA00" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));

    const composer = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    expect(screen.getByText("Copy link")).toBeTruthy();

    fireEvent.change(composer, { target: { value: "hello room" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    expect(await screen.findByText("hello room", {}, { timeout: 10_000 })).toBeTruthy();
  });

  it("shows a term the TA marks as bold in bold, and a person's message exactly as typed (ADR-0012)", async () => {
    // The teaching method puts each new term in bold and the model writes that as **term**.
    // In the TA's first real conversation the asterisks were shown as they were.
    const switchTa = (on: boolean) =>
      fetch(`http://localhost:${port}/api/admin/settings`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ADMIN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ taOn: on }),
      });
    await switchTa(true);
    await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const composer = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    // The stand-in TA repeats what it was sent, so its answer holds the same marks.
    fireEvent.change(composer, { target: { value: "is the **base case** what stops it? 2**3 is 8" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));

    await waitFor(() => expect(document.querySelector(".messages strong")?.textContent).toBe("base case"), {
      timeout: 10_000,
    });
    const taText = document.querySelector(".messages strong")!.parentElement!.textContent;
    // No asterisks around the term, and a lone ** is left alone. (The TA's first answer in a
    // room also ends with its note on limits, so this is the start of the text.)
    expect(taText).toMatch(/^echo: Mina: is the base case what stops it\? 2\*\*3 is 8/);
    expect(screen.getByText("is the **base case** what stops it? 2**3 is 8")).toBeTruthy(); // Mina's own message
    await switchTa(false); // as the other tests on this server expect to find it
  });

  it("shows an example the TA lays out between ``` lines in fixed-width type, without the marks (ADR-0012)", async () => {
    // Asked the real model, the TA put its worked examples between ``` lines in most answers.
    // The columns of a table like the one below only line up in fixed-width type.
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });

    const tutor = await app.rooms.addAgentToRoom(roomId, "Tutor");
    const answer = "Fill the **table** from the left:\n\n```\nn:    0  1  2\nfib:  0  1  1\n```\n\nEach slot is filled once.";
    await act(async () => void (await app.rooms.postMessage(tutor, answer)));

    // (The Markdown step ends the block with a line break, which a browser does not show.)
    await waitFor(() => expect(document.querySelector(".messages pre")?.textContent?.trimEnd()).toBe("n:    0  1  2\nfib:  0  1  1"), {
      timeout: 10_000,
    });
    const whole = document.querySelector(".messages pre")!.parentElement!.textContent!;
    expect(whole).not.toContain("```");
    expect(whole).toContain("Fill the table from the left:");
    expect(whole).toContain("Each slot is filled once.");
  });

  it("says what is stored and who can read it before a person types a name (ADR-0009)", async () => {
    // Someone who opens a class's link decides here whether to write anything. The facts
    // they need: the room is readable by everyone with the link, and what they write is sent
    // to an AI service. A deployed page without this would break ADR-0009's condition.
    await openRoomPage();
    render(<App />);
    await screen.findByPlaceholderText("Your name", {}, { timeout: 10_000 });

    const statement = screen.getByText("What is stored, and who can read it").closest("details")!;
    expect(statement.textContent).toContain("every message in the room");
    expect(statement.textContent).toContain("everyone who has the class's link can read the room");
    expect(statement.textContent).toContain("sent to OpenRouter");
    expect(statement.textContent).toContain("To have a class and its room deleted");
  });

  it("shows a drawing the TA sends in the conversation, and a person's own SVG text as text (ADR-0013)", async () => {
    // The whole way: the TA's message is stored by the server, sent over the socket and shown
    // by the page as a drawing. The same text typed by a person is not a drawing: only the
    // TA's messages are read as Markdown and drawings.
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });

    const drawing =
      'The stack:\n\n```svg\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><title>One call</title>' +
      '<rect x="5" y="5" width="120" height="40" fill="var(--panel)" stroke="var(--line)"/>' +
      '<text x="15" y="30" fill="var(--ink)" font-size="14">fact(3)</text></svg>\n```';
    fireEvent.change(screen.getByPlaceholderText("Write a message"), { target: { value: drawing } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    const tutor = await app.rooms.addAgentToRoom(roomId, "Tutor");
    await act(async () => void (await app.rooms.postMessage(tutor, drawing)));

    await waitFor(() => expect(document.querySelectorAll(".messages svg")).toHaveLength(1), { timeout: 10_000 });
    const svg = document.querySelector(".messages li.agent svg")!;
    expect(svg.getAttribute("aria-label")).toBe("One call");
    expect(svg.querySelector("text")!.textContent).toBe("fact(3)");
    expect(document.querySelector(".messages li.mine")!.textContent).toContain("<rect x=");
    expect(document.querySelector(".messages li.mine svg")).toBeNull();
  });

  it("says how to be sure of an answer from the TA once a second person writes (ADR-0010, step L3)", async () => {
    // In a room with several people the TA answers only what seems meant for it, so the page
    // has to tell people the sure way. Alone, the TA answers everything and the hint would
    // only be noise.
    const switchTa = (on: boolean) =>
      fetch(`http://localhost:${port}/api/admin/settings`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ADMIN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ taOn: on }),
      });
    await switchTa(true);
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const composer = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    fireEvent.change(composer, { target: { value: "what is a prefix?" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    await screen.findByText("what is a prefix?", {}, { timeout: 10_000 });
    expect(screen.queryByText(/to be sure of an answer/)).toBeNull();

    const leo = await app.rooms.addParticipant(roomId, "human", "Leo");
    await act(async () => void (await app.rooms.postMessage(leo, "Mina, lunch at 12?")));
    expect(await screen.findByText(/to be sure of an answer/, {}, { timeout: 10_000 })).toBeTruthy();
    await switchTa(false); // as the other tests on this server expect to find it
  });
});

// The message box and attached files, taken from Agent Rooms with their tests (its ADR-0013).
describe("the message box and attached files (ADR-0014)", () => {
  async function joined() {
    localStorage.clear();
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const box = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    return { roomId, box };
  }
  const stored = async (roomId: string) =>
    (
      await pool.query("SELECT body, attachment_name, attachment_text FROM messages WHERE room_id = $1 ORDER BY id", [
        roomId,
      ])
    ).rows;

  it("keeps the line breaks of pasted text, and Enter sends it", async () => {
    // The one-line box dropped line breaks, so a pasted problem arrived as one long line.
    const { roomId, box } = await joined();
    fireEvent.change(box, { target: { value: "Problem 3:\n(a) find the base case\n(b) prove it stops" } });
    await act(async () => fireEvent.keyDown(box, { key: "Enter" }));
    await waitFor(async () => expect((await stored(roomId)).map((r) => r.body)).toEqual(["Problem 3:\n(a) find the base case\n(b) prove it stops"]), {
      timeout: 10_000,
    });
  });

  it("does not send on Shift+Enter, or on the Enter that confirms Chinese input", async () => {
    const { roomId, box } = await joined();
    fireEvent.change(box, { target: { value: "你好" } });
    await act(async () => fireEvent.keyDown(box, { key: "Enter", shiftKey: true }));
    await act(async () => fireEvent.keyDown(box, { key: "Enter", isComposing: true }));
    await new Promise((r) => setTimeout(r, 500));
    expect(await stored(roomId)).toEqual([]);
    expect((box as HTMLTextAreaElement).value).toBe("你好"); // still there to finish
  });

  it("attaches a .md file with the paperclip button and shows it in the room, closed", async () => {
    const { roomId, box } = await joined();
    const text = `# Lecture 7\n${"Notes for the TA to teach from. ".repeat(300)}`; // ~9,600 characters
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [new File([text], "lecture-7.md", { type: "text/markdown" })] } });
      await new Promise((r) => setTimeout(r, 50)); // file.text() is async
    });
    expect(screen.getByText(/lecture-7\.md · 9,/)).toBeTruthy(); // named before it is sent

    fireEvent.change(box, { target: { value: "can you teach me this?" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    await waitFor(async () => expect(await stored(roomId)).toHaveLength(1), { timeout: 10_000 });
    expect(await stored(roomId)).toEqual([{ body: "can you teach me this?", attachment_name: "lecture-7.md", attachment_text: text }]);
    const shown = await screen.findByText(/📄 lecture-7\.md/, { selector: "summary" }, { timeout: 10_000 });
    expect(shown.closest("details")?.open).toBe(false); // closed until someone opens it
  });

  it("refuses a file that is not .txt or .md, before sending anything", async () => {
    await joined();
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => {
      fireEvent.change(fileInput, { target: { files: [new File(["%PDF"], "slides.pdf")] } });
    });
    expect(screen.getByText("Only .txt and .md files can be attached.")).toBeTruthy();
  });

  it("turns typed text over 4,000 characters into an attached file with one click", async () => {
    // Pasting a long piece of context that does not fit one message.
    const { roomId, box } = await joined();
    const pasted = "Context for the TA. ".repeat(300); // 6,000 characters, 5,999 without the last space
    fireEvent.change(box, { target: { value: pasted } });
    expect(screen.getByText(/5,999 \/ 4,000 characters/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Send" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Send it as a file instead" }));
    expect((box as HTMLTextAreaElement).value).toBe("");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    await waitFor(async () => expect(await stored(roomId)).toHaveLength(1), { timeout: 10_000 });
    expect((await stored(roomId))[0]).toEqual({ body: "", attachment_name: "pasted-text.txt", attachment_text: pasted.trim() });
  });

  it("draws the attach button's paperclip itself, not with the 📎 emoji (Clippy on Windows)", async () => {
    // Found by 3XIA00 in Agent Rooms (2026-12-11): the 📎 emoji is drawn by Windows as
    // Clippy, the Office assistant with eyes. The button came here with that fix; this keeps it.
    await joined();
    const attach = screen.getByRole("button", { name: "Attach a .txt or .md file" });
    expect(attach.textContent).not.toContain("📎");
    expect(attach.querySelector("svg path")).not.toBeNull();
  });
});

const SONNET = "anthropic/claude-sonnet-5.5"; // the server's model until the owner chooses another
const HAIKU = "anthropic/claude-haiku-5.5";
/** Put the owner's settings back as a new server has them, for the tests that follow. */
const resetOwnerSettings = async () =>
  void (await app.settings.update({ taOn: false, allowedModels: null, defaultModel: null }));

describe("choosing a model in a room (ADR-0015)", () => {
  afterEach(resetOwnerSettings);

  it("shows the choice only once the owner offers two models, and names the model under the answer it wrote", async () => {
    await app.settings.update({ taOn: true });
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const box = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    // One model: nothing to choose, so nothing is shown.
    expect(screen.queryByLabelText("Model that answers you")).toBeNull();

    // The owner offers a second model while the room is open.
    await act(async () => void (await app.settings.update({ allowedModels: [SONNET, HAIKU], defaultModel: SONNET })));
    const picker = (await screen.findByLabelText("Model that answers you", {}, { timeout: 10_000 })) as HTMLSelectElement;
    expect(picker.value).toBe(SONNET);
    expect([...picker.options].map((o) => o.textContent)).toEqual(["Claude Sonnet 5.5 (default)", "Claude Haiku 5.5"]);

    fireEvent.change(picker, { target: { value: HAIKU } });
    // The page shows the choice once the server has stored it with this person.
    await waitFor(() => expect(picker.value).toBe(HAIKU), { timeout: 10_000 });
    const { rows } = await pool.query("SELECT model FROM participants WHERE room_id = $1 AND kind = 'human'", [roomId]);
    expect(rows).toEqual([{ model: HAIKU }]);

    fireEvent.change(box, { target: { value: "what is a base case?" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    await waitFor(
      () => expect(document.querySelector(".messages li.agent .who")?.textContent).toContain("· Claude Haiku 5.5"),
      { timeout: 10_000 },
    );
  });
});

describe("owner page", () => {
  it("lets the owner tick a second model and make it the default; rooms are then offered both (ADR-0015)", async () => {
    localStorage.clear(); // no password remembered from another test
    try {
      jsdom.reconfigure({ url: `http://localhost:${port}/#/admin` });
      render(<App />);
      fireEvent.change(screen.getByLabelText("Admin password"), { target: { value: ADMIN } });
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Unlock" })));

      // As the server starts: its own model, offered alone and the default.
      const sonnet = (await screen.findByLabelText("Offer Claude Sonnet 5.5", {}, { timeout: 10_000 })) as HTMLInputElement;
      expect(sonnet.checked).toBe(true);
      expect(sonnet.disabled).toBe(true); // the default cannot be taken off the list
      const haikuDefault = screen.getByLabelText("Claude Haiku 5.5 is the default") as HTMLInputElement;
      expect(haikuDefault.disabled).toBe(true); // not offered yet, so it cannot be the default

      fireEvent.click(screen.getByLabelText("Offer Claude Haiku 5.5"));
      fireEvent.click(haikuDefault);
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save models" })));

      expect(await screen.findByText(/^Saved\./, {}, { timeout: 10_000 })).toBeTruthy();
      expect(app.ta!.models).toEqual({ offered: [HAIKU, SONNET], defaultModel: HAIKU });
    } finally {
      await resetOwnerSettings();
      localStorage.clear(); // the page remembers the password; the next test types it again
    }
  });

  it("lets the owner change the daily limit in dollars and shows the limit that now applies (ADR-0011)", async () => {
    // On a deployed server this page is the only place the owner can change the limit.
    jsdom.reconfigure({ url: `http://localhost:${port}/#/admin` });
    render(<App />);
    fireEvent.change(screen.getByLabelText("Admin password"), { target: { value: ADMIN } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Unlock" })));

    const box = (await screen.findByLabelText("Daily limit in US dollars", {}, { timeout: 10_000 })) as HTMLInputElement;
    expect(box.value).toBe("2"); // the value the server started with
    fireEvent.change(box, { target: { value: "3.5" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));

    expect(await screen.findByText(/of \$3\.50/, {}, { timeout: 10_000 })).toBeTruthy();
    expect(app.ta!.limits.dollarsPerDay).toBe(3.5);
  });
});

describe("creating a class (ADR-0010, step L2)", () => {
  /** Open the form and give the class a name. */
  function openForm(name: string) {
    localStorage.clear();
    jsdom.reconfigure({ url: `http://localhost:${port}/#/` });
    render(<App />);
    fireEvent.change(screen.getByLabelText("Class name"), { target: { value: name } });
  }
  const create = () => act(async () => fireEvent.click(screen.getByRole("button", { name: "Create the class" })));

  /** After the page has moved to the class's room: give a name and go in. */
  async function joinAs(name: string) {
    const box = await screen.findByPlaceholderText("Your name", {}, { timeout: 10_000 });
    createdRooms.push(roomIdFromHash(location.hash)!);
    fireEvent.change(box, { target: { value: name } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
  }

  it("creates a class from pasted notes and a repository, and its room says what the TA teaches from", async () => {
    openForm("Networks, final review");
    fireEvent.click(screen.getByRole("button", { name: "Add pasted text" }));
    fireEvent.change(screen.getByLabelText("Title of resource 1"), { target: { value: "Lecture 4 notes" } });
    fireEvent.change(screen.getByLabelText("Text of resource 1"), {
      target: { value: "A router forwards packets by longest-prefix match." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add a GitHub repository" }));
    // Typed the way people do, without https://
    fireEvent.change(screen.getByLabelText("Repository link of resource 2"), {
      target: { value: "github.com/octocat/Hello-World" },
    });
    await create();
    await joinAs("Mina");

    expect(await screen.findByText("Networks, final review", {}, { timeout: 10_000 })).toBeTruthy();
    expect(screen.getByText("The TA teaches from 2 resources")).toBeTruthy();
    expect(screen.getByText(/Lecture 4 notes/)).toBeTruthy();
    // The repository's README is linked at the exact commit that was read.
    const link = screen.getByRole("link", { name: "octocat/Hello-World (README)" });
    expect(link.getAttribute("href")).toBe(
      "https://github.com/octocat/Hello-World/tree/7fd1a60b01f91b314f59955a4e4d4e80d8edf11d",
    );
  });

  it("creates a class with no resources, and its room says the TA has nothing from the course", async () => {
    openForm("Things I am curious about");
    await create();
    await joinAs("Mina");
    expect(await screen.findByText(/This class has no resources/, {}, { timeout: 10_000 })).toBeTruthy();
  });

  it("shows the server's reason when a repository is private or missing, and stays on the form", async () => {
    openForm("Networks");
    fireEvent.click(screen.getByRole("button", { name: "Add a GitHub repository" }));
    fireEvent.change(screen.getByLabelText("Repository link of resource 1"), {
      target: { value: "https://github.com/octocat/private-or-missing" },
    });
    await create();
    expect(await screen.findByText(/make it public first/, {}, { timeout: 10_000 })).toBeTruthy();
    expect(location.hash).toBe("#/");
  });

  it("explains a link that is not a repository without asking the server, and stays on the form", async () => {
    openForm("Networks");
    fireEvent.click(screen.getByRole("button", { name: "Add a GitHub repository" }));
    fireEvent.change(screen.getByLabelText("Repository link of resource 1"), {
      target: { value: "https://gitlab.com/someone/project" },
    });
    await create();
    expect(screen.getByText(/It should look like https:\/\/github.com\/your-name\/your-project/)).toBeTruthy();
    expect(location.hash).toBe("#/");
  });

  it("counts the pasted text against what a class can hold, and refuses more before sending it", async () => {
    openForm("Networks");
    fireEvent.click(screen.getByRole("button", { name: "Add pasted text" }));
    fireEvent.change(screen.getByLabelText("Title of resource 1"), { target: { value: "The whole textbook" } });
    fireEvent.change(screen.getByLabelText("Text of resource 1"), { target: { value: "x".repeat(60_001) } });
    expect(screen.getByText("60,001 of 60,000 characters used.")).toBeTruthy();
    await create();
    expect(screen.getByText(/a class can hold 60,000/)).toBeTruthy();
    expect(location.hash).toBe("#/");
  });
});

describe("coming back to a room (Agent Rooms ADR-0008)", () => {
  it("offers 'Continue as …' when this browser has been in the room before, and resumes that person", async () => {
    const roomId = await openRoomPage();
    const first = render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const composer = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    fireEvent.change(composer, { target: { value: "remember me" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
    await screen.findByText("remember me", {}, { timeout: 10_000 });
    first.unmount(); // closed the tab

    render(<App />); // opened the link again later
    // Both choices are offered: continue as before, or a new name (someone else on this computer).
    expect(screen.getByPlaceholderText("Your name")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue as Mina" })));
    // Same person: the old message is still "mine", and no second participant appeared.
    const old = await screen.findByText("remember me", {}, { timeout: 10_000 });
    expect(old.closest("li")?.className).toBe("mine");
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM participants WHERE room_id = $1", [roomId]);
    expect(rows[0].n).toBe(1);
  });

  it("offers your last name as a button in a room you're new to, and both names where you used another (QST-NAME-PREFILL)", async () => {
    // 3XIA00's report: a friend joining a new room had to type his name again. 3XIA00's
    // layout (2026-12-04, with a screenshot): "Continue as <name>" buttons, and an empty box
    // for anything else.
    localStorage.clear(); // a browser that has never been in any room
    const continueButtons = () =>
      screen.queryAllByRole("button", { name: /^Continue as / }).map((b) => b.textContent);
    const nameBox = () => (screen.getByPlaceholderText("Your name") as HTMLInputElement).value;
    const joined = () => screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    const people = async (roomId: string) =>
      (await pool.query("SELECT display_name FROM participants WHERE room_id = $1 ORDER BY created_at", [roomId])).rows.map(
        (r: { display_name: string }) => r.display_name,
      );

    // First room ever: nothing to offer, just the box.
    const roomA = await openRoomPage();
    let page = render(<App />);
    expect(continueButtons()).toEqual([]);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await joined();
    page.unmount();

    // A room she's new to (say, one she just created): one click as Mina, the box stays empty.
    const roomB = await openRoomPage();
    page = render(<App />);
    expect(continueButtons()).toEqual(["Continue as Mina"]);
    expect(nameBox()).toBe("");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue as Mina" })));
    await joined();
    page.unmount();
    expect(await people(roomB)).toEqual(["Mina"]);

    // Back in room B: the same name once, as the button that resumes her.
    jsdom.reconfigure({ url: `http://localhost:${port}/#/r/${roomB}` });
    page = render(<App />);
    expect(continueButtons()).toEqual(["Continue as Mina"]);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Mina L." } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await joined();
    page.unmount();

    // Room A, where she was "Mina", while her last name is now "Mina L.": both buttons.
    jsdom.reconfigure({ url: `http://localhost:${port}/#/r/${roomA}` });
    render(<App />);
    expect(continueButtons()).toEqual(["Continue as Mina", "Continue as Mina L."]);
    expect(nameBox()).toBe("");
    // "Mina L." is new to room A: a new participant, while "Mina" there stays who she was.
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue as Mina L." })));
    await joined();
    expect(await people(roomA)).toEqual(["Mina", "Mina L."]);
  });
});

describe("Regression tests", () => {
  describe("whom to ask for deletion", () => {
    // Bug (found 2026-12-11, while preparing DEPLOY.md, the guide for running a copy): the
    // statement of what is stored told people to ask for deletion on
    // github.com/3XIA00/AI-TA/issues, an address fixed in the code. A copy deployed by
    // someone else would have sent its learners to a person who does not hold their data.
    // Fixed: the address is a build setting, VITE_CONTACT_URL, which the Pages workflow fills
    // with the deploying repository's own issues page unless its owner names another. A page
    // built without one names no address at all.
    afterEach(() => vi.unstubAllEnvs());
    const statement = async () => {
      await openRoomPage();
      render(<App />);
      await screen.findByPlaceholderText("Your name", {}, { timeout: 10_000 });
      return screen.getByText("What is stored, and who can read it").closest("details")!;
    };

    it("sends them to the address this copy of the site was built with", async () => {
      vi.stubEnv("VITE_CONTACT_URL", "https://github.com/a-professor/their-ai-ta/issues");
      const shown = await statement();
      expect(shown.querySelector("a")?.getAttribute("href")).toBe("https://github.com/a-professor/their-ai-ta/issues");
      expect(shown.innerHTML).not.toContain("3XIA00");
    });

    it("shows a mail address as the address itself", async () => {
      vi.stubEnv("VITE_CONTACT_URL", "mailto:ta-owner@school.example");
      const link = (await statement()).querySelector("a")!;
      expect(link.getAttribute("href")).toBe("mailto:ta-owner@school.example");
      expect(link.textContent).toBe("ta-owner@school.example");
    });

    it("names no address when the site was built without one, or with something that is not a web or mail address", async () => {
      for (const setting of ["", "javascript:alert(1)"]) {
        vi.stubEnv("VITE_CONTACT_URL", setting);
        const shown = await statement();
        expect(shown.querySelector("a")).toBeNull();
        expect(shown.textContent).toContain("ask whoever gave you this link");
        cleanup();
      }
    });
  });

  it("brings back an earlier identity in the room after using another name, by button or by typing it (QST-ROOM-IDENTITIES)", async () => {
    // Bug (reported by 3XIA00, 2026-12-04, screenshot same_id_but_different_side.png): joined
    // as "3XIA00" and wrote; reloaded and joined under a second name; reloaded and typed
    // "3XIA00" again. The first message then showed on the left. The page kept ONE identity
    // per room, so the second name replaced the first, and typing "3XIA00" made a new
    // participant with the same name. Fixed: the page keeps every identity it used in the
    // room; each gets a "Continue as …" button, and typing one of those names resumes it.
    // The second half is 3XIA00's follow-up: a name used in another room since then must not
    // push the room's own names out.
    localStorage.clear();
    const joinTyping = async (name: string) => {
      fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: name } });
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
      await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    };
    const say = async (text: string) => {
      fireEvent.change(screen.getByPlaceholderText("Write a message"), { target: { value: text } });
      await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send" })));
      await screen.findByText(text, {}, { timeout: 10_000 });
    };
    const continueButtons = () =>
      screen.queryAllByRole("button", { name: /^Continue as / }).map((b) => b.textContent);
    const participants = async (roomId: string) =>
      (await pool.query("SELECT count(*)::int AS n FROM participants WHERE room_id = $1", [roomId])).rows[0].n;
    const openRoom = (roomId: string) => jsdom.reconfigure({ url: `http://localhost:${port}/#/r/${roomId}` });

    const roomA = await openRoomPage();
    let page = render(<App />);
    await joinTyping("3XIA00");
    await say("first, as 3XIA00");
    page.unmount();

    page = render(<App />); // reload, and join under a second name
    await joinTyping("Mina");
    page.unmount();

    // Reload: both names are offered, newest first; typing the first one brings it back.
    page = render(<App />);
    expect(continueButtons()).toEqual(["Continue as Mina", "Continue as 3XIA00"]);
    await joinTyping("3XIA00");
    const first = await screen.findByText("first, as 3XIA00", {}, { timeout: 10_000 });
    expect(first.closest("li")?.className).toBe("mine");
    expect(await participants(roomA)).toBe(2); // 3XIA00 and Mina; no second 3XIA00
    page.unmount();

    // Follow-up: a third name in another room, then back to room A.
    await openRoomPage();
    page = render(<App />);
    await joinTyping("Leo");
    page.unmount();
    openRoom(roomA);
    page = render(<App />);
    expect(continueButtons()).toEqual(["Continue as 3XIA00", "Continue as Mina", "Continue as Leo"]);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Continue as 3XIA00" })));
    const again = await screen.findByText("first, as 3XIA00", {}, { timeout: 10_000 });
    expect(again.closest("li")?.className).toBe("mine");
    expect(await participants(roomA)).toBe(2);
  });

  it("heals itself after the server restarts: no 'Reload', same person, missed messages appear (Agent Rooms ADR-0008)", async () => {
    // Bug (reported by 3XIA00, 2026-11-24): a deployed room left open showed "Disconnected.
    // Reload the page to rejoin." Render's free server can restart or sleep, and browsers
    // drop connections of frozen tabs; the page treated any drop as the end. Fixed: the page
    // reconnects with backoff and resumes as the same participant; `joined` brings the history.
    const roomId = await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Stayer" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });

    // The server restarts (as Render's free tier may at any time) …
    await act(async () => {
      await app.close();
      await startApp(port);
    });
    // … and a friend writes while the page is still reconnecting.
    const friend = await app.rooms.addParticipant(roomId, "human", "Friend");
    await app.rooms.postMessage(friend, "did you miss me?");

    expect(await screen.findByText("did you miss me?", {}, { timeout: 15_000 })).toBeTruthy();
    expect(screen.queryByText(/Reload the page/)).toBeNull();
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 }); // usable again
    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM participants WHERE room_id = $1 AND display_name = 'Stayer'",
      [roomId],
    );
    expect(rows[0].n).toBe(1); // resumed, not joined twice
  });

  it("updates the 'TA is resting' note live when the owner flips the switch (Agent Rooms ADR-0009)", async () => {
    // Bug (reported by 3XIA00, 2026-11-30, screenshot agent_resting_notification): a room page
    // opened while the TA was off kept saying "resting" after the owner turned it on.
    // The page fetched /api/status once on mount and never again, while the server already
    // said {"taOn": true}. Fixed: the status comes with `joined`, and every switch flip is
    // pushed to open rooms as a `status` event over their WebSocket.
    await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Watcher" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByText(/TA is resting/, {}, { timeout: 10_000 });

    const flip = (on: boolean) =>
      fetch(`http://localhost:${port}/api/admin/settings`, {
        method: "POST",
        headers: { Authorization: `Bearer ${ADMIN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ taOn: on }),
      });
    await act(async () => void (await flip(true)));
    await waitFor(() => expect(screen.queryByText(/TA is resting/)).toBeNull(), { timeout: 10_000 });

    await act(async () => void (await flip(false)));
    await screen.findByText(/TA is resting/, {}, { timeout: 10_000 }); // and back, no reload
  });

  it("survives leaving the chat when the browser's scrollIntoView returns a Promise (M1 blank page)", async () => {
    // Bug: 3XIA00 joined a room and the page turned white: "TypeError: destroy is not a
    // function". The scroll effect was written `useEffect(() => ref.current?.scrollIntoView(...))`,
    // so it *returned* scrollIntoView's result. Current Chrome returns a Promise there; React
    // took it as the effect's cleanup and crashed calling it when StrictMode unmounted the
    // chat. Fixed by giving the effect a block body (it returns nothing).
    await openRoomPage();
    const view = render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Scroller" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });

    // Leaving the page runs every effect's cleanup. With the bug, this threw.
    expect(() => view.unmount()).not.toThrow();
  });

  it("joins exactly once and never shows 'Disconnected' when StrictMode remounts the chat (M1 two-tab check)", async () => {
    // Bug (found 2026-11-19 while chasing 3XIA00's "page turned white after Join"):
    // StrictMode mounts the chat, unmounts it, and mounts it again. The first mount's
    // WebSocket was closed while still connecting, which (a) throws/logs "WebSocket is closed
    // before the connection is established", and (b) fires that dead socket's onclose, which
    // could set "Disconnected. Reload the page" *after* the live socket had joined.
    // Fix: cleanup marks the socket disposed; a still-connecting socket closes itself on open
    // without joining; a disposed socket never touches state.
    const roomId = await openRoomPage();
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Once" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });

    // Give the discarded socket time to connect, close, and (formerly) clobber the status.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1_000)));
    expect(screen.queryByText(/Disconnected/)).toBeNull();

    // Exactly one participant: the discarded socket must not have joined as a ghost.
    const { rows } = await pool.query("SELECT count(*)::int AS n FROM participants WHERE room_id = $1", [
      roomId,
    ]);
    expect(rows[0].n).toBe(1);
  });

  it("tells the browser the message box is chat text, so it doesn't offer saved credit cards", async () => {
    // Bug (reported by 3XIA00, 2026-12-03, screenshot): clicking the message box made Chrome
    // pop up the visitor's saved Visa cards. The box was a bare <input> with no name and no
    // autocomplete hint, so Chrome's autofill guessed its purpose and guessed "card". A
    // friend could pick a card by accident and post its details into the room.
    // Fix: the box says what it is (name="message") and opts out of autofill
    // (autocomplete="off"). jsdom has no autofill, so this checks the hint Chrome reads;
    // whether the pop-up is gone is checked by hand in real Chrome after deploying.
    await openRoomPage();
    render(<App />);
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "Typist" } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Join" })));
    const composer = await screen.findByPlaceholderText("Write a message", {}, { timeout: 10_000 });
    expect(composer.getAttribute("autocomplete")).toBe("off");
    expect(composer.getAttribute("name")).toBe("message");
  });

  it("tells the browser the name box is a chat name, so it doesn't offer saved names and cards", async () => {
    // Bug (reported by 3XIA00, 2026-12-03, after the message box fix above): typing a name to
    // join a room, Chrome offered the visitor's saved name and credit cards. Same cause: a
    // bare <input> with no name and no autocomplete hint. Fix: name="displayName" and
    // autocomplete="off" (the page already suggests your last name itself). As above, jsdom
    // has no autofill: this checks the hint Chrome reads, and real Chrome is checked by hand.
    await openRoomPage();
    render(<App />);
    const nameBox = screen.getByPlaceholderText("Your name");
    expect(nameBox.getAttribute("autocomplete")).toBe("off");
    expect(nameBox.getAttribute("name")).toBe("displayName");
  });
});
