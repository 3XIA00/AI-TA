// The chat page. Screens are chosen by the URL's hash (Agent Rooms ADR-0007: GitHub Pages can
// only serve files, so a path like /r/<id> would 404 on reload; everything after # stays in
// the browser):
//   #/          → create a class (you get the link to its room)
//   #/r/<id>    → pick a name, then talk in that room with the others and the TA
//   #/admin     → the owner's page
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { hasDrawing, TaMessage } from "./TaMessage.tsx";
import { modelName, type ModelOffer } from "../shared/models.ts";
import type {
  Attachment,
  ChatMessage,
  ClientEvent,
  CreateClassRequest,
  CreateClassResponse,
  NewResource,
  Participant,
  ResourceInfo,
  RoomInfo,
  ServerEvent,
  StatusResponse,
} from "../shared/protocol.ts";
import {
  ATTACHMENT_EXTENSIONS,
  CLASS_RESOURCE_BUDGET,
  MAX_ATTACHMENT_LENGTH,
  MAX_CLASS_NAME_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_RESOURCES,
  MAX_RESOURCE_TITLE_LENGTH,
} from "../shared/protocol.ts";
import { parseRepoLink, REPO_LINK_HELP } from "../shared/repo-link.ts";
import { Admin } from "./Admin.tsx";
import {
  identityNamed,
  loadIdentities,
  loadLastName,
  otherName,
  resumeButtons,
  saveIdentity,
  type RememberedIdentity,
} from "./identity.ts";
import { apiUrl, contactUrl, WAKING_HINT, WAKING_HINT_AFTER_MS, webSocketUrl } from "./config.ts";

export function roomIdFromHash(hash: string): string | undefined {
  return /^#\/r\/([A-Za-z0-9_-]+)$/.exec(hash)?.[1];
}

export function App() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  if (hash === "#/admin") return <Admin />;
  const roomId = roomIdFromHash(hash);
  return roomId ? <Room key={roomId} roomId={roomId} /> : <Home />;
}

/** Shows the "waking up the server" hint if `busy` lasts longer than a few seconds. */
function useWakingHint(busy: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), WAKING_HINT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [busy]);
  return slow;
}

/** One resource being written in the form; `key` only keeps React's list stable. */
type DraftResource =
  | { key: number; kind: "text"; title: string; text: string }
  | { key: number; kind: "repository"; url: string };

const count = (n: number) => n.toLocaleString("en-US");

/**
 * The "create a class" form (ADR-0010, step L2): a name, any number of resources (or none),
 * and the start code when the server asks for one.
 */
function Home() {
  const [name, setName] = useState("");
  const [resources, setResources] = useState<DraftResource[]>([]);
  const nextKey = useRef(1);
  const [startCode, setStartCode] = useState("");
  const [codeRequired, setCodeRequired] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const slow = useWakingHint(busy);

  // Ask whether a start code is needed. This also nudges the free server awake as soon as
  // someone opens the page, so it's likely up by the time they click (Agent Rooms ADR-0007).
  // If the question fails, the code field stays hidden and the server's refusal explains.
  useEffect(() => {
    let cancelled = false;
    fetch(apiUrl("/api/status"))
      .then((res) => res.json() as Promise<StatusResponse>)
      .then((status) => {
        if (!cancelled) setCodeRequired(Boolean(status.startCodeRequired));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const change = (key: number, patch: Partial<{ title: string; text: string; url: string }>) =>
    setResources((list) => list.map((r) => (r.key === key ? ({ ...r, ...patch } as DraftResource) : r)));
  const remove = (key: number) => setResources((list) => list.filter((r) => r.key !== key));
  const addText = () =>
    setResources((list) => [...list, { key: nextKey.current++, kind: "text", title: "", text: "" }]);
  const addRepository = () =>
    setResources((list) => [...list, { key: nextKey.current++, kind: "repository", url: "" }]);

  // How much pasted text the class holds so far. A repository's README is only measured by
  // the server, after it is read.
  const pasted = resources.reduce((sum, r) => sum + (r.kind === "text" ? r.text.trim().length : 0), 0);

  async function create(e: FormEvent) {
    e.preventDefault();
    // Checked here for an instant answer; the server checks again and is the one that decides.
    for (const r of resources) {
      if (r.kind === "repository" && !parseRepoLink(r.url)) return setError(REPO_LINK_HELP);
    }
    if (pasted > CLASS_RESOURCE_BUDGET) {
      return setError(
        `The pasted text is ${count(pasted)} characters in all, and a class can hold ${count(CLASS_RESOURCE_BUDGET)}. Shorten or remove a resource.`,
      );
    }
    setBusy(true);
    setError(null);
    let res: Response;
    try {
      const request: CreateClassRequest = {
        name,
        resources: resources.map((r): NewResource =>
          r.kind === "text" ? { kind: "text", title: r.title, text: r.text } : { kind: "repository", url: r.url },
        ),
        startCode: startCode || undefined,
      };
      res = await fetch(apiUrl("/api/classes"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
    } catch (err) {
      setError(`Couldn't reach the server (${String(err)}). Is it running?`);
      return setBusy(false);
    }
    const body = (await res.json().catch(() => ({}))) as Partial<CreateClassResponse> & { error?: string };
    if (!res.ok || !body.roomId) {
      // A refused start code means the server wants one, even if the first question failed.
      if (res.status === 403) setCodeRequired(true);
      setError(body.error ?? `Couldn't create the class (HTTP ${res.status}).`);
      return setBusy(false);
    }
    location.hash = `/r/${body.roomId}`;
  }

  return (
    <main className="card">
      <h1>AI-TA</h1>
      <p>Create a class, give it what you are studying from, and learn it with a teaching assistant.</p>
      <form onSubmit={create} className="start">
        <label>
          Name of the class
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="For example: CIS 5300, final review"
            maxLength={MAX_CLASS_NAME_LENGTH}
            aria-label="Class name"
          />
        </label>
        {resources.map((r, i) => (
          <fieldset key={r.key} className="resource">
            <legend>Resource {i + 1}</legend>
            {r.kind === "text" ? (
              <>
                <input
                  value={r.title}
                  onChange={(e) => change(r.key, { title: e.target.value })}
                  placeholder="Title, for example: Lecture 4 notes"
                  maxLength={MAX_RESOURCE_TITLE_LENGTH}
                  aria-label={`Title of resource ${i + 1}`}
                />
                <textarea
                  value={r.text}
                  onChange={(e) => change(r.key, { text: e.target.value })}
                  placeholder="Paste the text here: notes, a syllabus, a problem set"
                  rows={6}
                  aria-label={`Text of resource ${i + 1}`}
                />
              </>
            ) : (
              <input
                value={r.url}
                onChange={(e) => change(r.key, { url: e.target.value })}
                placeholder="https://github.com/owner/repository (public; its README is read)"
                aria-label={`Repository link of resource ${i + 1}`}
              />
            )}
            <button type="button" className="link" onClick={() => remove(r.key)}>
              Remove
            </button>
          </fieldset>
        ))}
        {resources.length < MAX_RESOURCES && (
          <p className="add-resource">
            <button type="button" className="link" onClick={addText}>
              Add pasted text
            </button>
            <button type="button" className="link" onClick={addRepository}>
              Add a GitHub repository
            </button>
          </p>
        )}
        {pasted > 0 && (
          <p className="status">
            {count(pasted)} of {count(CLASS_RESOURCE_BUDGET)} characters used.
          </p>
        )}
        {codeRequired && (
          <label>
            Start code
            <input
              type="password"
              value={startCode}
              onChange={(e) => setStartCode(e.target.value)}
              placeholder="The code you were given"
              aria-label="Start code"
            />
          </label>
        )}
        <button type="submit" disabled={busy || !name.trim() || (codeRequired && !startCode.trim())}>
          {busy ? "Creating…" : "Create the class"}
        </button>
      </form>
      <p className="status">
        Resources are optional: a class can start empty. Everyone you give the class's link to can talk with the
        TA about what you put here, so share only material you may share. This tool is in testing.
      </p>
      <WhatIsStored />
      {busy && slow && <p className="status">{WAKING_HINT}</p>}
      {error && <p className="error">{error}</p>}
    </main>
  );
}

interface JoinAs {
  displayName: string;
  /** Resume this earlier identity (Agent Rooms ADR-0008), or undefined for a new participant. */
  participantId?: string;
}

function Room({ roomId }: { roomId: string }) {
  const [joinAs, setJoinAs] = useState<JoinAs | null>(null);
  if (!joinAs) {
    return (
      <NamePrompt
        identities={loadIdentities(roomId)}
        onContinue={(id) => setJoinAs({ displayName: id.displayName, participantId: id.participantId })}
        onSubmit={(name) => setJoinAs({ displayName: name })}
      />
    );
  }
  return <Chat roomId={roomId} displayName={joinAs.displayName} resumeId={joinAs.participantId} />;
}

/**
 * Pick a name. One "Continue as …" button per name this browser can offer, then the name box
 * for anything else (Agent Rooms ADR-0008):
 *   - each name this browser had in this room (the newest few): resumes that participant
 *     (QST-RESUME-SCOPE = B, QST-ROOM-IDENTITIES = B);
 *   - the last name you used anywhere, if not one of those: joins as a new participant under
 *     it (QST-NAME-PREFILL, as 3XIA00 refined it on 2026-12-04).
 * Typing a name this browser had in the room also resumes it, even one without a button.
 * The box always starts empty, so a different person on the same computer can type their own.
 */
function NamePrompt(props: {
  identities: RememberedIdentity[];
  onContinue: (identity: RememberedIdentity) => void;
  onSubmit: (name: string) => void;
}) {
  const { identities, onContinue, onSubmit } = props;
  const [lastName] = useState(() => otherName(identities, loadLastName()));
  const [name, setName] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    const typed = name.trim();
    if (!typed) return;
    const earlier = identityNamed(identities, typed);
    if (earlier) onContinue(earlier);
    else onSubmit(typed);
  }
  const buttons = resumeButtons(identities);
  const offers = buttons.length > 0 || Boolean(lastName);
  return (
    <main className="card">
      <h1>Join the room</h1>
      {buttons.map((identity) => (
        <button key={identity.participantId} className="continue" onClick={() => onContinue(identity)}>
          Continue as {identity.displayName}
        </button>
      ))}
      {lastName && (
        <button className="continue" onClick={() => onSubmit(lastName)}>
          Continue as {lastName}
        </button>
      )}
      {offers && <p className="status">or join with a new name:</p>}
      <form onSubmit={submit} className="row">
        {/* A chat display name, not a legal name: with no hint, Chrome offered the visitor's
            saved name and credit cards here (3XIA00, 2026-12-03). The page offers the last
            name used itself (QST-NAME-PREFILL), so browser autofill adds nothing. */}
        <input
          name="displayName"
          autoComplete="off"
          autoFocus={!offers}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={40}
        />
        <button type="submit" disabled={!name.trim()}>
          Join
        </button>
      </form>
      <WhatIsStored />
    </main>
  );
}

/**
 * The attach button's paperclip. Drawn here and not the 📎 emoji: Windows draws that emoji as
 * Clippy, the old Office assistant with eyes (3XIA00, 2026-12-11, in Agent Rooms), and every
 * system draws it differently. Uses the text colour, so it follows light and dark.
 */
function PaperclipIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M10.5 16V7a2 2 0 0 1 4 0v10a3.5 3.5 0 0 1-7 0V5.5a4.5 4.5 0 0 1 9 0V13" />
    </svg>
  );
}

/**
 * What is kept, who can read it, and how to have it deleted (ADR-0009: the page must say this
 * in plain words before anyone but the owner uses it). Shown where a person decides to type
 * something: before creating a class, and before joining a room. Each sentence states what
 * the server and the page do today; change it in the same commit as the behaviour.
 */
function WhatIsStored() {
  const contact = contactUrl();
  return (
    <details className="stored">
      <summary>What is stored, and who can read it</summary>
      <ul>
        <li>
          <strong>Stored on the server:</strong> a class's name and resources, the name you type, and every message in
          the room, yours and the TA's, with any file attached to it. No email address, no password, no account.
        </li>
        <li>
          <strong>Stored in this browser:</strong> which name you used in which room, so that you come back as the
          same person.
        </li>
        <li>
          <strong>Who can read it:</strong> everyone who has the class's link can read the room and write in it. The
          person who runs this site can read everything stored.
        </li>
        <li>
          <strong>Sent to an AI service:</strong> to write the TA's answers, the room's messages and attached files,
          the names in it and the class's resources are sent to OpenRouter and to the company whose model answers.
        </li>
        <li>
          <strong>To have a class and its room deleted:</strong> ask the person who runs this site
          {/* The address belongs to whoever deployed this copy (config.ts); never a fixed one. */}
          {contact ? (
            <>
              , at{" "}
              <a href={contact} target="_blank" rel="noopener noreferrer">
                {contact.startsWith("mailto:") ? contact.slice("mailto:".length) : "this page"}
              </a>
              . Give the class's name, not its link: what you write there may be public.
            </>
          ) : (
            <>: ask whoever gave you this link how to reach them. Give the class's name.</>
          )}
        </li>
      </ul>
      <p>So do not put anything private here, and share only material you may share. This tool is in testing.</p>
    </details>
  );
}

/** What the TA has been given to teach from: titles and sizes. The text itself stays on the server. */
function ClassResources({ resources }: { resources: ResourceInfo[] }) {
  if (resources.length === 0) {
    return (
      <p className="status resources">This class has no resources, so the TA teaches from what it knows.</p>
    );
  }
  return (
    <details className="status resources">
      <summary>
        The TA teaches from {resources.length === 1 ? "1 resource" : `${resources.length} resources`}
      </summary>
      <ul>
        {resources.map((r) => (
          <li key={r.id}>
            {r.source ? (
              <a href={r.source} target="_blank" rel="noreferrer">
                {r.title}
              </a>
            ) : (
              r.title
            )}{" "}
            ({count(r.chars)} characters)
          </li>
        ))}
      </ul>
    </details>
  );
}

const RETRY_MAX_MS = 30_000;


/** How many different people have written in what this page has of the room. */
function peopleWriting(messages: ChatMessage[]): number {
  return new Set(messages.filter((m) => m.kind === "human").map((m) => m.participantId)).size;
}

/** The TA's name as it signs its messages here; "TA" until it has written one. */
function taName(messages: ChatMessage[]): string {
  return messages.findLast((m) => m.kind === "agent")?.displayName ?? "TA";
}

function Chat({ roomId, displayName, resumeId }: { roomId: string; displayName: string; resumeId?: string }) {
  const [me, setMe] = useState<Participant | null>(null);
  const [connected, setConnected] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState("Connecting…");
  const [draft, setDraft] = useState("");
  const socketRef = useRef<WebSocket | null>(null);
  const bottomRef = useRef<HTMLLIElement | null>(null);
  const slow = useWakingHint(!connected && (status === "Connecting…" || status === "Reconnecting…"));
  // Whether the in-server agent is answering (Agent Rooms ADR-0009). It arrives with `joined`
  // and is updated live by `status` events when the owner flips the switch. A one-time fetch
  // on load used to go stale (regression test in App.test.tsx).
  const [taOn, setTaOn] = useState<boolean | null>(null);
  // The class this room belongs to (ADR-0010); arrives with `joined`.
  const [room, setRoom] = useState<RoomInfo | null>(null);
  // Model choice (ADR-0015): what the owner offers arrives with `joined` and is updated live
  // by `status`; this person's own choice is kept on the server with their place in the room.
  const [models, setModels] = useState<ModelOffer | null>(null);
  const [chosenModel, setChosenModel] = useState<string | null>(null);

  // The live connection (Agent Rooms ADR-0008). If it drops (server restart or sleep, frozen background
  // tab, laptop sleep, network change), reconnect on our own with backoff, and right away
  // when the tab becomes visible or the network comes back, resuming as the same participant.
  // The `joined` reply carries the room's recent history, so missed messages appear.
  useEffect(() => {
    let disposed = false;
    let socket: WebSocket | null = null;
    let participantId = resumeId;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      if (disposed) return;
      const s = new WebSocket(webSocketUrl());
      socket = s;
      socketRef.current = s;
      s.onopen = () => {
        // Cleanup ran while we were still connecting (React StrictMode does this on purpose in
        // development): close now that it's legal, without joining as a ghost participant.
        if (disposed) return s.close();
        const join: ClientEvent = { type: "join", roomId, displayName, ...(participantId ? { participantId } : {}) };
        s.send(JSON.stringify(join));
      };
      s.onmessage = (e) => {
        if (disposed || socket !== s) return;
        handle(JSON.parse(e.data as string) as ServerEvent);
      };
      s.onclose = () => {
        // A socket we threw away must not touch state or trigger a reconnect.
        if (disposed || socket !== s) return;
        setConnected(false);
        setStatus("Reconnecting…");
        const delay = Math.min(1_000 * 2 ** attempt, RETRY_MAX_MS);
        attempt++;
        retryTimer = setTimeout(connect, delay);
      };
    };

    const reconnectNow = () => {
      if (disposed || !socket || socket.readyState !== WebSocket.CLOSED) return;
      clearTimeout(retryTimer);
      connect();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") reconnectNow();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", reconnectNow);

    const handle = (event: ServerEvent) => {
      switch (event.type) {
        case "joined":
          attempt = 0;
          participantId = event.participant.id;
          saveIdentity(roomId, { participantId: event.participant.id, displayName: event.participant.displayName });
          setMe(event.participant);
          setMessages(event.history); // replaces the list: anything missed while away appears
          setRoom(event.room);
          setTaOn(event.taOn);
          setModels(event.models);
          setChosenModel(event.chosenModel);
          setConnected(true);
          setStatus("");
          break;
        case "status":
          setTaOn(event.taOn);
          setModels(event.models);
          break;
        case "model":
          setChosenModel(event.chosenModel);
          break;
        case "message":
          setMessages((prev) => [...prev, event.message]);
          break;
        case "error":
          setStatus(event.error);
          break;
      }
    };

    connect();
    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", reconnectNow);
      // Closing a still-connecting socket is an error in browsers ("WebSocket is closed before
      // the connection is established"); onopen closes it instead once it connects.
      if (socket && socket.readyState !== WebSocket.CONNECTING) socket.close();
    };
  }, [roomId, displayName, resumeId]);

  // Braces matter: an effect's return value is its cleanup. Without them this returned
  // scrollIntoView's result, which in current Chrome is a Promise, and React crashed calling
  // it on unmount ("destroy is not a function"): the M1 blank page.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // A .txt or .md file to send with the next message (ADR-0014; taken from Agent Rooms).
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [fileError, setFileError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const tooLong = draft.trim().length > MAX_MESSAGE_LENGTH;
  const canSend = connected && (Boolean(draft.trim()) || attachment !== null) && !tooLong;

  function send() {
    const body = draft.trim();
    if (!canSend || !socketRef.current) return;
    const event: ClientEvent = attachment ? { type: "send", body, attachment } : { type: "send", body };
    socketRef.current.send(JSON.stringify(event));
    setDraft("");
    setAttachment(null);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send();
  }

  function attach(a: Attachment) {
    if (!a.text.trim()) return setFileError(`${a.name} is empty.`);
    if (a.text.length > MAX_ATTACHMENT_LENGTH) {
      return setFileError(
        `${a.name} has ${a.text.length.toLocaleString()} characters; files can have at most ${MAX_ATTACHMENT_LENGTH.toLocaleString()}.`,
      );
    }
    setFileError("");
    setAttachment(a);
  }

  async function onFileChosen(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ""; // choosing the same file again still fires
    if (!file) return;
    if (!ATTACHMENT_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      return setFileError("Only .txt and .md files can be attached.");
    }
    attach({ name: file.name, text: await file.text() });
  }

  // Too long to type in one message: one click turns the text into an attached file instead.
  function draftToFile() {
    attach({ name: "pasted-text.txt", text: draft.trim() });
    if (draft.trim().length <= MAX_ATTACHMENT_LENGTH) setDraft("");
  }

  // Enter sends; Shift+Enter starts a new line. Not while an input method is still composing
  // (Chinese, Japanese…): there, Enter confirms the characters being typed.
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  // The message box grows with the text, up to a limit (CSS max-height), then scrolls.
  const draftRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const box = draftRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${box.scrollHeight}px`;
  }, [draft]);

  return (
    <main className="chat">
      <header>
        <strong>{room?.class ? room.class.name : "Conversation"}</strong>
        <span className="header-actions">
          {/* Shown only when there is something to choose: the owner offers two models or more. */}
          {models && models.offered.length > 1 && taOn !== false && (
            <select
              className="model-pick"
              aria-label="Model that answers you"
              title="The model that writes the TA's answers to your messages. Each person in the room chooses their own."
              // A choice the owner no longer offers counts as no choice, here as on the server.
              value={chosenModel && models.offered.includes(chosenModel) ? chosenModel : models.defaultModel}
              disabled={!connected}
              onChange={(e) =>
                socketRef.current?.send(JSON.stringify({ type: "choose-model", model: e.target.value } satisfies ClientEvent))
              }
            >
              {models.offered.map((id) => (
                <option key={id} value={id}>
                  {modelName(id)}
                  {id === models.defaultModel ? " (default)" : ""}
                </option>
              ))}
            </select>
          )}
          <button
            className="link"
            onClick={() => navigator.clipboard?.writeText(location.href)}
            title="Copy this class's link, to share it or to come back later"
          >
            Copy link
          </button>
        </span>
      </header>
      {room?.class && <ClassResources resources={room.class.resources} />}
      {taOn === false && (
        <p className="status notice">The TA is resting right now, so nobody will reply here yet.</p>
      )}
      <ol className="messages">
        {messages.map((m) => (
          <li
            key={m.id}
            className={m.participantId === me?.id ? "mine" : m.kind === "agent" && hasDrawing(m.body) ? "agent wide" : m.kind}
          >
            <span className="who">
              {m.displayName}
              {m.kind === "agent" && " 🤖"}
              {/* Which model wrote this answer (ADR-0015). Its notes about limits have none. */}
              {m.model && ` · ${modelName(m.model)}`}
            </span>
            {/* The TA's message is Markdown with drawings (TaMessage); a person's is shown as typed. */}
            {m.kind === "agent" ? <TaMessage text={m.body} /> : m.body && <span className="body">{m.body}</span>}
            {/* An attached file: closed until someone opens it, and shown as plain text. */}
            {m.attachment && (
              <details className="attachment">
                <summary>
                  📄 {m.attachment.name} · {m.attachment.text.length.toLocaleString()} characters
                </summary>
                <pre>{m.attachment.text}</pre>
              </details>
            )}
          </li>
        ))}
        {/* Scroll anchor. An <li>, not a <div>: an <ol> may only contain <li> elements. */}
        <li ref={bottomRef} className="anchor" aria-hidden="true" />
      </ol>
      {status && <p className="status">{slow ? WAKING_HINT : status}</p>}
      {taOn !== false && peopleWriting(messages) > 1 && (
        <p className="status hint">
          With several people here, the TA answers when a message seems meant for it. Put “{taName(messages)}” in
          your message to be sure of an answer.
        </p>
      )}
      {tooLong && (
        <p className="status error">
          {draft.trim().length.toLocaleString()} / {MAX_MESSAGE_LENGTH.toLocaleString()} characters.{" "}
          <button type="button" className="link" onClick={draftToFile}>
            Send it as a file instead
          </button>
        </p>
      )}
      {fileError && <p className="status error">{fileError}</p>}
      {attachment && (
        <p className="status attached">
          📄 {attachment.name} · {attachment.text.length.toLocaleString()} characters{" "}
          <button type="button" className="link" onClick={() => setAttachment(null)} aria-label="Remove the attached file">
            ✕
          </button>
        </p>
      )}
      <form onSubmit={submit} className="row composer">
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.md,text/plain,text/markdown"
          hidden
          onChange={(e) => void onFileChosen(e.target.files?.[0])}
        />
        <button
          type="button"
          className="attach"
          onClick={() => fileRef.current?.click()}
          disabled={!connected}
          title="Attach a .txt or .md file"
          aria-label="Attach a .txt or .md file"
        >
          <PaperclipIcon />
        </button>
        {/* Tell browsers this is chat text: with no hint, Chrome guessed it was a card field
            and offered saved credit cards (3XIA00, 2026-12-03). A multi-line box, so pasted
            text keeps its line breaks. */}
        <textarea
          ref={draftRef}
          name="message"
          autoComplete="off"
          rows={1}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={
            connected ? (attachment ? "Add a message (optional)" : "Write a message") : me ? "Reconnecting…" : "Joining…"
          }
          disabled={!connected}
        />
        <button type="submit" disabled={!canSend}>
          Send
        </button>
      </form>
    </main>
  );
}
