// The room server: plain node:http for the HTTP routes, `ws` for live chat (Agent Rooms ADR-0004).
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md): the outside-agent endpoint and
// room expiry are gone (ADR-0007 of this repository).
//
// HTTP
//   POST /api/classes         ← { name, resources, startCode? } → { classId, roomId }   make a class;
//                               its room's id is the link people use to get in
//   GET  /api/health          → { ok: true }
//   GET  /api/status          → { taOn, startCodeRequired }
//   GET  /api/admin/settings  → switch + today's usage   (Bearer ADMIN_TOKEN)
//   POST /api/admin/settings  ← { taOn?, dollarsPerDay?, allowedModels?, defaultModel? }   (Bearer ADMIN_TOKEN)
// WebSocket at /ws — see src/shared/protocol.ts for the messages.
import { createHash, timingSafeEqual } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type pg from "pg";
import { WebSocketServer, type WebSocket } from "ws";
import type {
  AdminSettingsResponse,
  ChatMessage,
  ClientEvent,
  CreateClassResponse,
  Participant,
  ServerEvent,
  StatusResponse,
} from "../shared/protocol.ts";
import { DEFAULT_MODEL } from "../agent/llm.ts";
import { isKnownModel, type ModelOffer } from "../shared/models.ts";
import { ClassRequestError, prepareClass } from "./classes.ts";
import { TeachingAssistant, type TaOptions } from "./ta.ts";
import { githubReader, type ReadRepository } from "./github.ts";
import { RoomError, RoomService } from "./rooms.ts";
import { MAX_DOLLARS_PER_DAY, modelOffer, SettingsStore, type OwnerSettings } from "./settings.ts";

export interface RoomServer {
  server: Server;
  rooms: RoomService;
  settings: SettingsStore;
  ta: TeachingAssistant | undefined;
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
  ta?: TaOptions;
  /** Password for /api/admin/*. Without it, the admin endpoints are disabled. */
  adminToken?: string;
  /** Keeps this server's switches separate from others sharing the database (tests). */
  settingsScope?: string;
  /**
   * The code a person must give to create a class (ADR-0008 QST-OPEN-START = B).
   * Without it, creating is open: right on a laptop, wrong on the internet.
   */
  startCode?: string;
  /** How a repository given as a resource is read. Default: GitHub, without a token. */
  readRepository?: ReadRepository;
}

export const DEFAULT_ALLOWED_ORIGINS = ["http://localhost:5173"];

interface Context {
  rooms: RoomService;
  settings: SettingsStore;
  ta: TeachingAssistant | undefined;
  /** The models offered in a room right now, and the default (ADR-0015). */
  models: () => ModelOffer;
  allowed: Set<string>;
  adminToken: string | undefined;
  startCode: string | undefined;
  readRepository: ReadRepository;
}

export function createRoomServer(pool: pg.Pool, options: RoomServerOptions = {}): RoomServer {
  const rooms = new RoomService(pool);
  const settings = new SettingsStore(pool, options.settingsScope);
  const ta = options.ta ? new TeachingAssistant(rooms, settings, options.ta) : undefined;
  ta?.start();
  // Without a TA nothing answers, but the owner page still shows and saves the list.
  const models = () => ta?.models ?? modelOffer(settings.get(), DEFAULT_MODEL);
  const ctx: Context = {
    rooms,
    settings,
    ta,
    models,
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
  wss.on("connection", (socket) => handleSocket(rooms, settings, Boolean(ta), models, socket));

  return {
    server,
    rooms,
    settings,
    ta,
    ready,
    close: async () => {
      ta?.stop();
      await ta?.idle();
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
  if (req.method === "POST" && req.url === "/api/classes") return handleCreateClass(ctx, req, res);
  if (req.method === "GET" && req.url === "/api/health") {
    return sendJson(res, 200, { ok: true });
  }
  if (req.method === "GET" && req.url === "/api/status") {
    const body: StatusResponse = {
      taOn: Boolean(ctx.ta) && ctx.settings.get().taOn,
      startCodeRequired: Boolean(ctx.startCode),
    };
    return sendJson(res, 200, body);
  }
  if (req.url === "/api/admin/settings") return handleAdmin(ctx, req, res);
  sendJson(res, 404, { error: "Not found" });
}

/**
 * The largest "create a class" request the server reads, in bytes: room for a full budget of
 * resources in a script that takes several bytes a character, and nothing like a file upload.
 */
const CLASS_REQUEST_LIMIT = 400_000;

/**
 * Make a class (ADR-0010, step L2). The start code is checked first, when the server has
 * one (ADR-0008 QST-OPEN-START = B); then classes.ts checks the request. Each check refuses
 * before anything is stored.
 */
async function handleCreateClass(ctx: Context, req: IncomingMessage, res: ServerResponse) {
  let text: string;
  try {
    text = await readBody(req, CLASS_REQUEST_LIMIT);
  } catch {
    return sendJson(res, 413, { error: "That is more text than a class can hold. Shorten or remove a resource." });
  }
  let request: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(text || "{}");
    request = parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return sendJson(res, 400, { error: "The request wasn't understood. Reload the page and try again." });
  }
  if (ctx.startCode && !secretMatches(request.startCode, ctx.startCode)) {
    return sendJson(res, 403, { error: "That start code isn't right. Ask whoever gave you this page for the code." });
  }
  let prepared: Awaited<ReturnType<typeof prepareClass>>;
  try {
    prepared = await prepareClass(request, ctx.readRepository);
  } catch (err) {
    if (err instanceof ClassRequestError) return sendJson(res, err.status, { error: err.message });
    throw err;
  }
  const body: CreateClassResponse = await ctx.rooms.createClass(prepared.name, prepared.resources);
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
    // The default must be one of the models offered, as the two would stand after this
    // change (ADR-0015). Refused here, so that what is stored always makes sense together.
    const next = { ...ctx.settings.get(), ...patch };
    if (next.allowedModels && !next.allowedModels.includes(next.defaultModel ?? ctx.models().defaultModel)) {
      return sendJson(res, 400, { error: "The default model must be one of the models people can choose." });
    }
    await ctx.settings.update(patch);
  } else if (req.method !== "GET") {
    return sendJson(res, 405, { error: "Use GET or POST." });
  }
  const body: AdminSettingsResponse = {
    ...ctx.settings.get(),
    taAvailable: Boolean(ctx.ta),
    repliesToday: (await ctx.ta?.repliesToday()) ?? 0,
    perDay: ctx.ta?.limits.perDay ?? 0,
    perRoomPerHour: ctx.ta?.limits.perRoomPerHour ?? 0,
    spentToday: (await ctx.ta?.spentToday()) ?? null,
    dollarsPerDay: ctx.ta?.limits.dollarsPerDay ?? 0,
    allowedModels: ctx.models().offered,
    defaultModel: ctx.models().defaultModel,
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
  if ("taOn" in d) {
    if (typeof d.taOn !== "boolean") throw new Error("taOn must be true or false.");
    patch.taOn = d.taOn;
  }
  if ("dollarsPerDay" in d) {
    const dollars = d.dollarsPerDay;
    if (typeof dollars !== "number" || !Number.isFinite(dollars) || dollars < 0 || dollars > MAX_DOLLARS_PER_DAY) {
      throw new Error(`The daily limit must be a number of US dollars from 0 to ${MAX_DOLLARS_PER_DAY}.`);
    }
    // To the cent: the page shows two decimals, and what it shows should be what applies.
    patch.dollarsPerDay = Math.round(dollars * 100) / 100;
  }
  // Model choice (ADR-0015). Only models on the server's own list, because that list is
  // where a call's price comes from: a model the server cannot price is not offered.
  if ("allowedModels" in d) {
    const list = d.allowedModels;
    if (!Array.isArray(list) || list.length === 0 || !list.every((m) => typeof m === "string" && isKnownModel(m))) {
      throw new Error("Choose at least one model, from the models on the list.");
    }
    patch.allowedModels = [...new Set(list as string[])];
  }
  if ("defaultModel" in d) {
    if (typeof d.defaultModel !== "string" || !isKnownModel(d.defaultModel)) {
      throw new Error("The default model must be one of the models on the list.");
    }
    patch.defaultModel = d.defaultModel;
  }
  return patch;
}

/**
 * Read a request's body as text, refusing one larger than `limit` bytes.
 * The pieces are joined as bytes and decoded once: a body arrives cut at arbitrary bytes, and
 * decoding each piece by itself breaks any character that a cut falls inside (regression
 * test in app.test.ts: long notes in Chinese).
 */
async function readBody(req: IncomingMessage, limit = 10_000): Promise<string> {
  const pieces: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const piece = typeof chunk === "string" ? Buffer.from(chunk) : (chunk as Buffer);
    size += piece.length;
    if (size > limit) throw new Error("Body too large.");
    pieces.push(piece);
  }
  return Buffer.concat(pieces).toString("utf8");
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
  taAvailable: boolean,
  models: () => ModelOffer,
  socket: WebSocket,
) {
  let participant: Participant | null = null;
  let unsubscribe: (() => void) | null = null;
  let unsubscribeSettings: (() => void) | null = null;
  const taOn = () => taAvailable && settings.get().taOn;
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
        // page checked once on load and went stale (regression test in App.test.tsx). The
        // models the owner offers travel the same way (ADR-0015).
        unsubscribeSettings = settings.onChange(() => {
          if (live) send({ type: "status", taOn: taOn(), models: models() });
        });
        const room = await rooms.roomInfo(joined.roomId);
        const history = await rooms.history(joined.roomId);
        const chosenModel = await rooms.chosenModel(joined.id);
        participant = joined;
        send({ type: "joined", participant: joined, room, history, taOn: taOn(), models: models(), chosenModel });
        const seen = new Set(history.map((m) => m.id));
        for (const message of buffered) {
          if (!seen.has(message.id)) send({ type: "message", message });
        }
        live = true;
        return;
      }
      case "send": {
        if (!participant) throw new RoomError("Join a room before sending messages.");
        await rooms.postMessage(participant, event.body, event.attachment);
        return;
      }
      case "choose-model": {
        if (!participant) throw new RoomError("Join a room before choosing a model.");
        // Only what the owner offers right now; the page shows the same list, but anyone can
        // send the server anything.
        if (!models().offered.includes(event.model)) throw new RoomError("That model isn't offered here.");
        await rooms.chooseModel(participant.id, event.model);
        send({ type: "model", chosenModel: event.model });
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
    // A file sent with the message (ADR-0014). One that is not a name and a text is refused
    // as malformed below; it is never passed on half-checked.
    const a = e.attachment as { name?: unknown; text?: unknown } | undefined;
    if (a === undefined) return { type: "send", body: e.body };
    if (typeof a?.name === "string" && typeof a?.text === "string") {
      return { type: "send", body: e.body, attachment: { name: a.name, text: a.text } };
    }
  }
  if (e?.type === "choose-model" && typeof e.model === "string") return { type: "choose-model", model: e.model };
  throw new RoomError("Unknown or malformed message.");
}
