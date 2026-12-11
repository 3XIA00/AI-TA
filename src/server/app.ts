// The room server: plain node:http for the HTTP routes, `ws` for live chat (Agent Rooms ADR-0004).
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md): the outside-agent endpoint and
// room expiry are gone (ADR-0007 of this repository).
//
// HTTP
//   POST /api/rooms           ← { repoUrl, mode, startCode? } → { roomId }   start a conversation
//                               about a repository; its id is the link back to it
//   GET  /api/health          → { ok: true }
//   GET  /api/status          → { demoAgent, startCodeRequired }
//   GET  /api/admin/settings  → switch + today's usage   (Bearer ADMIN_TOKEN)
//   POST /api/admin/settings  ← { demoAgent? }           (Bearer ADMIN_TOKEN)
// WebSocket at /ws — see src/shared/protocol.ts for the messages.
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type pg from "pg";
import { WebSocketServer, type WebSocket } from "ws";
import type {
  AdminSettingsResponse,
  ChatMessage,
  ClientEvent,
  CreateRoomResponse,
  Participant,
  ServerEvent,
  StatusResponse,
} from "../shared/protocol.ts";
import { parseRepoLink, REPO_LINK_HELP } from "../shared/repo-link.ts";
import { DemoAgent, type DemoAgentOptions } from "./demo-agent.ts";
import { githubReader, RepoReadError, type ReadRepository, type RepoSnapshot } from "./github.ts";
import { RoomError, RoomService } from "./rooms.ts";
import { SettingsStore, type OwnerSettings } from "./settings.ts";

export interface RoomServer {
  server: Server;
  rooms: RoomService;
  settings: SettingsStore;
  demo: DemoAgent | undefined;
  /** Resolves once the owner's switches are loaded from the database. */
  ready: Promise<void>;
  close(): Promise<void>;
}

export interface RoomServerOptions {
  /**
   * Web origins whose pages may use this server (Agent Rooms ADR-0007), e.g. the GitHub Pages
   * site. Default: the local Vite dev server.
   */
  allowedOrigins?: string[];
  /** The in-server agent (Agent Rooms ADR-0009). Without it, rooms have people only. */
  demo?: DemoAgentOptions;
  /** Password for /api/admin/*. Without it, the admin endpoints are disabled. */
  adminToken?: string;
  /** Keeps this server's switches separate from others sharing the database (tests). */
  settingsScope?: string;
  /**
   * The code a person must give to start a conversation (ADR-0008 QST-OPEN-START = B).
   * Without it, starting is open: right on a laptop, wrong on the internet.
   */
  startCode?: string;
  /** How a repository is read (ADR-0008, step 2). Default: GitHub, without a token. */
  readRepository?: ReadRepository;
}

export const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173"];

interface Context {
  rooms: RoomService;
  settings: SettingsStore;
  demo: DemoAgent | undefined;
  allowed: Set<string>;
  adminToken: string | undefined;
  startCode: string | undefined;
  readRepository: ReadRepository;
}

export function createRoomServer(pool: pg.Pool, options: RoomServerOptions = {}): RoomServer {
  const rooms = new RoomService(pool);
  const settings = new SettingsStore(pool, options.settingsScope);
  const demo = options.demo ? new DemoAgent(rooms, settings, options.demo) : undefined;
  demo?.start();
  const ctx: Context = {
    rooms,
    settings,
    demo,
    allowed: new Set(options.allowedOrigins ?? DEFAULT_ALLOWED_ORIGINS),
    adminToken: options.adminToken,
    startCode: options.startCode?.trim() || undefined,
    readRepository: options.readRepository ?? githubReader(),
  };
  const ready = settings.load().then(() => {});
  const allowed = ctx.allowed;
  const server = createServer((req, res) => {
    handleHttp(ctx, req, res).catch((err) => {
      console.error("HTTP handler failed:", err);
      if (!res.headersSent) sendJson(res, 500, { error: "Internal error" });
    });
  });

  // Browsers don't apply CORS to WebSockets, so the server checks the page's origin itself.
  // No Origin header = not a browser page (tests, scripts): allowed.
  const wss = new WebSocketServer({
    server,
    path: "/ws",
    verifyClient: ({ origin }: { origin?: string }) => !origin || allowed.has(origin),
  });
  wss.on("connection", (socket) => handleSocket(rooms, settings, Boolean(demo), socket));

  return {
    server,
    rooms,
    settings,
    demo,
    ready,
    close: async () => {
      demo?.stop();
      await demo?.idle();
      await new Promise<void>((resolve, reject) => {
        for (const client of wss.clients) client.terminate();
        wss.close();
        server.closeAllConnections();
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}

async function handleHttp(ctx: Context, req: IncomingMessage, res: ServerResponse) {
  const { rooms, allowed } = ctx;
  // CORS (Agent Rooms ADR-0007): the page on GitHub Pages is a different origin from this server.
  const origin = req.headers.origin;
  if (origin && !allowed.has(origin)) {
    // CORS alone only stops a foreign page from *reading* the answer; the request would still
    // run (e.g. create a room). Refuse it outright. No Origin = not a browser page: allowed.
    return sendJson(res, 403, { error: "This site isn't allowed to use this server." });
  }
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, POST");
    // The admin page sends a password header and a JSON body, so it needs a preflight.
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.writeHead(204);
    return res.end();
  }
  if (req.method === "POST" && req.url === "/api/rooms") return handleCreateRoom(ctx, req, res);
  if (req.method === "GET" && req.url === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === "GET" && req.url === "/api/status") {
    const body: StatusResponse = {
      demoAgent: Boolean(ctx.demo) && ctx.settings.get().demoAgent,
      startCodeRequired: Boolean(ctx.startCode),
    };
    return sendJson(res, 200, body);
  }
  if (req.url === "/api/admin/settings") return handleAdmin(ctx, req, res);
  sendJson(res, 404, { error: "Not found" });
}

/**
 * Start a conversation about a repository (ADR-0008, step 1). Checks happen in this order,
 * each refusing before anything is stored, read from GitHub or sent to a model:
 *   1. the start code, when the server has one (QST-OPEN-START = B);
 *   2. the link names a GitHub repository;
 *   3. the mode is one this server offers (advice only until milestone 3);
 *   4. GitHub has a public, non-empty repository there (the first thing that costs a request).
 */
async function handleCreateRoom(ctx: Context, req: IncomingMessage, res: ServerResponse) {
  let request: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse((await readBody(req)) || "{}");
    request = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return sendJson(res, 400, { error: "The request wasn't understood. Reload the page and try again." });
  }
  if (ctx.startCode && !secretMatches(request.startCode, ctx.startCode)) {
    return sendJson(res, 403, { error: "That start code isn't right. Ask whoever gave you this page for the code." });
  }
  const repo = typeof request.repoUrl === "string" ? parseRepoLink(request.repoUrl) : null;
  if (!repo) return sendJson(res, 400, { error: REPO_LINK_HELP });
  if (request.mode !== "advice") {
    return sendJson(res, 400, { error: "Only advice conversations can be started for now." });
  }
  // Step 2: read the repository now, so a link to nothing (or to a private repository) is
  // refused here, with a reason the student can act on, and no conversation is stored.
  let snapshot: RepoSnapshot;
  try {
    snapshot = await ctx.readRepository(repo);
  } catch (err) {
    if (err instanceof RepoReadError) return sendJson(res, err.studentCanFix ? 400 : 503, { error: err.message });
    throw err;
  }
  const body: CreateRoomResponse = { roomId: await ctx.rooms.createRoom(repo, "advice", snapshot) };
  sendJson(res, 201, body);
}

/**
 * Compare a presented secret with the real one. Both are hashed first, so the comparison
 * takes the same time whatever was presented, including its length.
 */
function secretMatches(presented: unknown, secret: string): boolean {
  if (typeof presented !== "string") return false;
  const digest = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(digest(presented.trim()), digest(secret));
}

/** The owner's switch (Agent Rooms ADR-0009 QST-DEMO-SWITCH = B), behind ADMIN_TOKEN. */
async function handleAdmin(ctx: Context, req: IncomingMessage, res: ServerResponse) {
  if (!ctx.adminToken) return sendJson(res, 503, { error: "Admin disabled: set ADMIN_TOKEN on the server." });
  if (!bearerMatches(req.headers.authorization, ctx.adminToken)) {
    return sendJson(res, 401, { error: "Wrong admin password." });
  }
  if (req.method === "POST") {
    let patch: Partial<OwnerSettings>;
    try {
      patch = parseSettingsPatch(await readBody(req));
    } catch (err) {
      return sendJson(res, 400, { error: (err as Error).message });
    }
    await ctx.settings.update(patch);
  } else if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Use GET or POST." });
  }
  const body: AdminSettingsResponse = {
    ...ctx.settings.get(),
    demoAvailable: Boolean(ctx.demo),
    repliesToday: (await ctx.demo?.repliesToday()) ?? 0,
    perDay: ctx.demo?.limits.perDay ?? 0,
    perRoomPerHour: ctx.demo?.limits.perRoomPerHour ?? 0,
    roomCount: await ctx.rooms.countRooms(),
  };
  sendJson(res, 200, body);
}

function parseSettingsPatch(text: string): Partial<OwnerSettings> {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Body must be JSON.");
  }
  const patch: Partial<OwnerSettings> = {};
  const d = (data ?? {}) as Record<string, unknown>;
  if ("demoAgent" in d) {
    if (typeof d.demoAgent !== "boolean") throw new Error("demoAgent must be true or false.");
    patch.demoAgent = d.demoAgent;
  }
  return patch;
}

async function readBody(req: IncomingMessage, limit = 10_000): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) throw new Error("Body too large.");
  }
  return body;
}

function bearerMatches(header: string | undefined, token: string): boolean {
  const presented = Buffer.from(header ?? "");
  const expected = Buffer.from(`Bearer ${token}`);
  return presented.length === expected.length && timingSafeEqual(presented, expected);
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

/** One browser tab = one socket = (after `join`) one participant in one room. */
function handleSocket(
  rooms: RoomService,
  settings: SettingsStore,
  demoAvailable: boolean,
  socket: WebSocket,
) {
  let participant: Participant | null = null;
  let unsubscribe: (() => void) | null = null;
  let unsubscribeSettings: (() => void) | null = null;
  const demoOn = () => demoAvailable && settings.get().demoAgent;
  // Handle this socket's events strictly in order, so a `send` that arrives right behind
  // its `join` waits for the join to finish instead of being rejected as "not joined".
  let queue: Promise<void> = Promise.resolve();

  const send = (event: ServerEvent) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(event));
  };

  socket.on("message", (raw) => {
    queue = queue.then(async () => {
      try {
        await handleEvent(parseClientEvent(raw.toString()));
      } catch (err) {
        if (err instanceof RoomError) return send({ type: "error", error: err.message });
        console.error("WebSocket handler failed:", err);
        send({ type: "error", error: "Something went wrong on the server." });
      }
    });
  });

  socket.on("close", () => {
    unsubscribe?.();
    unsubscribeSettings?.();
  });

  async function handleEvent(event: ClientEvent) {
    switch (event.type) {
      case "join": {
        if (participant) throw new RoomError("You have already joined a room.");
        // Resume the same person if the page says who it was (Agent Rooms ADR-0008); otherwise
        // a new participant. A resumed id must belong to a human in *this* room.
        const resumed = event.participantId ? await rooms.resumeHuman(event.roomId, event.participantId) : null;
        const joined = resumed ?? (await rooms.addParticipant(event.roomId, "human", event.displayName));
        // Subscribe *before* reading history, buffering live messages until history is
        // sent — otherwise a message posted between the two steps would be lost.
        const buffered: ChatMessage[] = [];
        let live = false;
        unsubscribe = rooms.onMessage(joined.roomId, (message) => {
          if (live) send({ type: "message", message });
          else buffered.push(message);
        });
        // The owner's switch reaches open rooms live (the "resting" note). Before this, the
        // page checked once on load and went stale (regression test in App.test.tsx).
        unsubscribeSettings = settings.onChange(() => {
          if (live) send({ type: "status", demoAgent: demoOn() });
        });
        const room = await rooms.roomInfo(joined.roomId);
        const history = await rooms.history(joined.roomId);
        participant = joined;
        send({ type: "joined", participant: joined, room, history, demoAgent: demoOn() });
        const seen = new Set(history.map((m) => m.id));
        for (const message of buffered) {
          if (!seen.has(message.id)) send({ type: "message", message });
        }
        live = true;
        return;
      }
      case "send": {
        if (!participant) throw new RoomError("Join a room before sending messages.");
        await rooms.postMessage(participant, event.body);
        return;
      }
    }
  }
}

/** Validate untrusted JSON from the browser into a ClientEvent. */
function parseClientEvent(text: string): ClientEvent {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new RoomError("Malformed message.");
  }
  const e = data as Record<string, unknown> | null;
  if (e?.type === "join" && typeof e.roomId === "string" && typeof e.displayName === "string") {
    const pid = e.participantId;
    // Participant ids are UUIDs; anything else is ignored (treated as a fresh join).
    const participantId =
      typeof pid === "string" && /^[0-9a-f-]{36}$/i.test(pid) ? pid : undefined;
    return { type: "join", roomId: e.roomId, displayName: e.displayName, participantId };
  }
  if (e?.type === "send" && typeof e.body === "string") {
    return { type: "send", body: e.body };
  }
  throw new RoomError("Unknown or malformed message.");
}
