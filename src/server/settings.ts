// The owner's settings (Agent Rooms ADR-0009 switch), stored in Postgres so a change is
// instant and survives restarts. Read once at startup and cached; every update writes through.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import type pg from "pg";

export interface OwnerSettings {
  /** Is the in-server agent answering? Default off: a fresh deploy never spends money by surprise. */
  taOn: boolean;
  /**
   * The TA stops for the day once its model calls have cost this many US dollars (ADR-0011).
   * Null until the owner sets it on the owner page; the server's own value (DAILY_DOLLARS, or
   * its default) applies until then. Here and not only in the server's environment, so it can
   * be changed on a deployed server without a restart.
   */
  dollarsPerDay: number | null;
}

export const DEFAULT_SETTINGS: OwnerSettings = {
  taOn: false,
  dollarsPerDay: null,
};

/** The most the owner page accepts as a daily limit: a guard against a slip of the keyboard. */
export const MAX_DOLLARS_PER_DAY = 100;

export class SettingsStore {
  readonly #pool: pg.Pool;
  readonly #key: string;
  #current: OwnerSettings = { ...DEFAULT_SETTINGS };
  readonly #listeners = new Set<(s: OwnerSettings) => void>();

  /** Be told whenever the owner changes a setting (e.g. to update open rooms live). */
  onChange(listener: (s: OwnerSettings) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** `scope` separates independent servers sharing one database (tests use their own). */
  constructor(pool: pg.Pool, scope = "default") {
    this.#pool = pool;
    this.#key = `${scope}:owner`;
  }

  async load(): Promise<OwnerSettings> {
    const { rows } = await this.#pool.query<{ value: Partial<OwnerSettings> }>(
      "SELECT value FROM settings WHERE key = $1",
      [this.#key],
    );
    this.#current = { ...DEFAULT_SETTINGS, ...(rows[0]?.value ?? {}) };
    return this.get();
  }

  get(): OwnerSettings {
    return { ...this.#current };
  }

  async update(patch: Partial<OwnerSettings>): Promise<OwnerSettings> {
    const next = { ...this.#current, ...patch };
    await this.#pool.query(
      `INSERT INTO settings (key, value) VALUES ($1, $2)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [this.#key, JSON.stringify(next)],
    );
    this.#current = next;
    for (const listener of this.#listeners) listener(this.get());
    return this.get();
  }
}
