// The chat page. Screens are chosen by the URL's hash (Agent Rooms ADR-0007: GitHub Pages can
// only serve files, so a path like /r/<id> would 404 on reload; everything after # stays in
// the browser):
//   #/          → start a conversation (you get its link)
//   #/r/<id>    → pick a name, then talk in that conversation
//   #/admin     → the owner's page
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  ChatMessage,
  ClientEvent,
  CreateRoomRequest,
  CreateRoomResponse,
  Participant,
  RoomInfo,
  ServerEvent,
  StatusResponse,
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
import { apiUrl, WAKING_HINT, WAKING_HINT_AFTER_MS, webSocketUrl } from "./config.ts";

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

/** The start form (ADR-0008, step 1): a repository link, and the start code when the server asks for one. */
function Home() {
  const [repoUrl, setRepoUrl] = useState("");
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

  async function start(e: FormEvent) {
    e.preventDefault();
    // Checked here for an instant answer; the server checks again and is the one that decides.
    if (!parseRepoLink(repoUrl)) return setError(REPO_LINK_HELP);
    setBusy(true);
    setError(null);
    let res: Response;
    try {
      const request: CreateRoomRequest = { repoUrl, mode: "advice", startCode: startCode || undefined };
      res = await fetch(apiUrl("/api/rooms"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
      });
    } catch (err) {
      setError(`Couldn't reach the server (${String(err)}). Is it running?`);
      return setBusy(false);
    }
    const body = (await res.json().catch(() => ({}))) as Partial<CreateRoomResponse> & { error?: string };
    if (!res.ok || !body.roomId) {
      // A refused start code means the server wants one, even if the first question failed.
      if (res.status === 403) setCodeRequired(true);
      setError(body.error ?? `Couldn't start a conversation (HTTP ${res.status}).`);
      return setBusy(false);
    }
    location.hash = `/r/${body.roomId}`;
  }

  return (
    <main className="card">
      <h1>AI-TA</h1>
      <p>Talk through your project with an AI teaching assistant.</p>
      <form onSubmit={start} className="start">
        <label>
          Link to your project's public GitHub repository
          <input
            autoFocus
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            placeholder="https://github.com/your-name/your-project"
            aria-label="Repository link"
          />
        </label>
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
        <button type="submit" disabled={busy || !repoUrl.trim() || (codeRequired && !startCode.trim())}>
          {busy ? "Starting…" : "Start a conversation"}
        </button>
      </form>
      <p className="status">The TA reads your repository's README. This tool is in testing: use your own work.</p>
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
    </main>
  );
}

const RETRY_MAX_MS = 30_000;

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
  const [demoOn, setDemoOn] = useState<boolean | null>(null);
  // What this conversation is about (ADR-0008); arrives with `joined`.
  const [room, setRoom] = useState<RoomInfo | null>(null);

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
          setDemoOn(event.demoAgent);
          setConnected(true);
          setStatus("");
          break;
        case "status":
          setDemoOn(event.demoAgent);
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

  function submit(e: FormEvent) {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !socketRef.current) return;
    socketRef.current.send(JSON.stringify({ type: "send", body } satisfies ClientEvent));
    setDraft("");
  }

  return (
    <main className="chat">
      <header>
        <strong>
          {room?.repo ? (
            <>
              About{" "}
              <a
                href={`https://github.com/${room.repo.owner}/${room.repo.name}`}
                target="_blank"
                rel="noreferrer"
              >
                {room.repo.owner}/{room.repo.name}
              </a>
              {room.snapshot && (
                <span className="commit" title={`The TA read your repository as it was at commit ${room.snapshot.commit}`}>
                  {" "}
                  at <code>{room.snapshot.commit.slice(0, 7)}</code>
                </span>
              )}
            </>
          ) : (
            "Conversation"
          )}
        </strong>
        <span className="header-actions">
          <button
            className="link"
            onClick={() => navigator.clipboard?.writeText(location.href)}
            title="Copy this conversation's link, to come back to it later"
          >
            Copy link
          </button>
        </span>
      </header>
      {demoOn === false && (
        <p className="status notice">The TA is resting right now, so nobody will reply here yet.</p>
      )}
      {room?.snapshot && !room.snapshot.hasReadme && (
        <p className="status notice">
          Your repository has no README, so the TA knows only what you tell it here. Add a README that explains
          your project, then start a new conversation.
        </p>
      )}
      {room?.snapshot?.readmeTruncated && (
        <p className="status notice">Your README is very long. The TA read only the first part of it.</p>
      )}
      <ol className="messages">
        {messages.map((m) => (
          <li key={m.id} className={m.participantId === me?.id ? "mine" : m.kind}>
            <span className="who">
              {m.displayName}
              {m.kind === "agent" && " 🤖"}
            </span>
            <span className="body">{m.body}</span>
          </li>
        ))}
        {/* Scroll anchor. An <li>, not a <div>: an <ol> may only contain <li> elements. */}
        <li ref={bottomRef} className="anchor" aria-hidden="true" />
      </ol>
      {status && <p className="status">{slow ? WAKING_HINT : status}</p>}
      <form onSubmit={submit} className="row composer">
        {/* Tell browsers this is chat text: with no hint, Chrome guessed it was a card field
            and offered saved credit cards (3XIA00, 2026-12-03). */}
        <input
          name="message"
          autoComplete="off"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={connected ? "Write a message" : me ? "Reconnecting…" : "Joining…"}
          disabled={!connected}
        />
        <button type="submit" disabled={!connected || !draft.trim()}>
          Send
        </button>
      </form>
    </main>
  );
}
