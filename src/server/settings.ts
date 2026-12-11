// The owner's settings (Agent Rooms ADR-0009 switch), stored in Postgres so a change is
// instant and survives restarts. Read once at startup and cached; every update writes through.
// Adapted from Agent Rooms at c59c435 (see ATTRIBUTION.md).
import type pg from "pg";
import type { ModelOffer } from "../shared/models.ts";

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
  /**
   * The models a person in a room may choose among (ADR-0015), by id, from
   * src/shared/models.ts. Null until the owner saves a list: only the default answers.
   */
  allowedModels: string[] | null;
  /**
   * The model that answers a person who has not chosen one. Null until the owner chooses:
   * the model this server started with (AGENT_MODEL, or the default in src/agent/llm.ts).
   */
  defaultModel: string | null;
}

export const DEFAULT_SETTINGS: OwnerSettings = {
  taOn: false,
  dollarsPerDay: null,
  allowedModels: null,
  defaultModel: null,
};

/**
 * What applies right now (ADR-0015): the models offered in a room and the one that answers
 * by default. `startModel` is the model this server started with. The default is always
 * among the offered ones, whatever is stored.
 */
export function modelOffer(settings: OwnerSettings, startModel: string): ModelOffer {
  const defaultModel = settings.defaultModel ?? startModel;
  const offered = settings.allowedModels ?? [];
  return { offered: offered.includes(defaultModel) ? [...offered] : [defaultModel, ...offered], defaultModel };
}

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
