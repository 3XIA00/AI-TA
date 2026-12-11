// The owner's page at #/admin (Agent Rooms ADR-0009 QST-DEMO-SWITCH = B). In M4 it grows into
// the settings page (rubric, TA instructions, notice: ADR-0005 of this repository).
// The admin password (ADMIN_TOKEN) is remembered in this browser only; the server checks it on
// every request, so without it the page can read and change nothing.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import { useEffect, useState, type FormEvent } from "react";
import type { AdminSettingsResponse } from "../shared/protocol.ts";
import { apiUrl } from "./config.ts";

const TOKEN_KEY = "aiTa.adminToken";

function loadToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function saveToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Private windows may block storage; the page still works for this visit.
  }
}

export function Admin() {
  const [token, setToken] = useState(loadToken);
  const [settings, setSettings] = useState<AdminSettingsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function call(method: "GET" | "POST", patch?: Partial<AdminSettingsResponse>) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(apiUrl("/api/admin/settings"), {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(patch ? { "Content-Type": "application/json" } : {}),
        },
        body: patch ? JSON.stringify(patch) : undefined,
      });
      const body = (await res.json()) as AdminSettingsResponse & { error?: string };
      if (res.status === 401) {
        saveToken("");
        setToken("");
        setSettings(null);
        throw new Error("Wrong admin password.");
      }
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      setSettings(body);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (token) void call("GET");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per password
  }, [token]);

  if (!token) return <PasswordPrompt onSubmit={(t) => (saveToken(t), setToken(t))} error={error} />;

  return (
    <main className="card admin">
      <h1>Owner switches</h1>
      {!settings && !error && <p className="status">Loading…</p>}
      {settings && (
        <>
          {!settings.taAvailable && (
            <p className="error">The server has no model key configured (set OPENROUTER_KEY).</p>
          )}
          <Switch
            label="TA"
            hint="Answers students in conversations. Off = no model cost."
            on={settings.taOn}
            disabled={busy || !settings.taAvailable}
            onToggle={() => call("POST", { taOn: !settings.taOn })}
          />
          <p className="status">
            Replies today: {settings.repliesToday} / {settings.perDay} · per conversation: up to{" "}
            {settings.perRoomPerHour} an hour · conversations: {settings.roomCount}
          </p>
          {settings.spentToday !== null && (
            <>
              <DailyLimit
                dollars={settings.dollarsPerDay}
                disabled={busy}
                onSave={(dollarsPerDay) => call("POST", { dollarsPerDay })}
              />
              <p className="status">
                Spent on the model today: ${settings.spentToday.toFixed(2)} of ${settings.dollarsPerDay.toFixed(2)}.
                At the limit the TA stops until midnight UTC.
              </p>
            </>
          )}
        </>
      )}
      {error && <p className="error">{error}</p>}
      <p>
        <button className="link" onClick={() => (saveToken(""), setToken(""), setSettings(null))}>
          Forget password on this browser
        </button>
      </p>
    </main>
  );
}

function PasswordPrompt({ onSubmit, error }: { onSubmit: (token: string) => void; error: string | null }) {
  const [value, setValue] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (value.trim()) onSubmit(value.trim());
  }
  return (
    <main className="card">
      <h1>Owner switches</h1>
      <form onSubmit={submit} className="row">
        <input
          type="password"
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Admin password"
          aria-label="Admin password"
        />
        <button type="submit" disabled={!value.trim()}>
          Unlock
        </button>
      </form>
      {error && <p className="error">{error}</p>}
    </main>
  );
}

/**
 * The daily limit in dollars (ADR-0011). It is here, and not only in the server's settings
 * file, so the owner can change it on a deployed server without restarting it.
 */
function DailyLimit(props: { dollars: number; disabled: boolean; onSave: (dollars: number) => void }) {
  const [value, setValue] = useState(String(props.dollars));
  // Show what the server holds whenever it answers, e.g. after a save it rounded to the cent.
  useEffect(() => setValue(String(props.dollars)), [props.dollars]);
  const dollars = Number(value);
  const valid = value.trim() !== "" && Number.isFinite(dollars) && dollars >= 0;
  function submit(e: FormEvent) {
    e.preventDefault();
    if (valid) props.onSave(dollars);
  }
  return (
    <form onSubmit={submit} className="switch-row">
      <div>
        <strong>Daily limit</strong>: ${props.dollars.toFixed(2)}
        <div className="hint">
          The TA stops for the day once its model calls have cost this much. A value saved here replaces the
          server's own setting.
        </div>
      </div>
      <span className="limit-edit">
        <input
          type="number"
          min="0"
          step="0.5"
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-label="Daily limit in US dollars"
        />
        <button type="submit" disabled={props.disabled || !valid || dollars === props.dollars}>
          Save
        </button>
      </span>
    </form>
  );
}

function Switch(props: { label: string; hint: string; on: boolean; disabled: boolean; onToggle: () => void }) {
  return (
    <div className="switch-row">
      <div>
        <strong>{props.label}</strong>: {props.on ? "ON" : "OFF"}
        <div className="hint">{props.hint}</div>
      </div>
      <button onClick={props.onToggle} disabled={props.disabled}>
        Turn {props.on ? "off" : "on"}
      </button>
    </div>
  );
}
