// What the TA's model calls have cost, kept in the database (ADR-0011).
//
// In the database and not in memory, because a free Render server restarts whenever it has
// been idle: a count kept in memory would start again from zero several times a day, and
// this count is the only spending limit the key has.
//
// A row holds when, which model, how many tokens and the cost. It holds nothing that was
// said, and not which room: enough to count, nothing to read.
import type pg from "pg";
import { callCost, type CallUsage } from "../agent/prices.ts";

/** "reply": the full answer. "decision": the small question asked first in a shared room. */
export type CallPurpose = "reply" | "decision";

export class SpendingLedger {
  readonly #pool: pg.Pool;
  readonly #taName: string;

  /** `taName` keeps one TA's spending apart from another's in the same database (tests). */
  constructor(pool: pg.Pool, taName: string) {
    this.#pool = pool;
    this.#taName = taName;
  }

  async record(purpose: CallPurpose, usage: CallUsage): Promise<void> {
    await this.#pool.query(
      `INSERT INTO model_calls (ta_name, purpose, model, prompt_tokens, completion_tokens, cost_usd)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [this.#taName, purpose, usage.model, usage.promptTokens, usage.completionTokens, callCost(usage)],
    );
  }

  /** US dollars spent since midnight UTC, the same day the limit on replies counts. */
  async today(): Promise<number> {
    const midnight = new Date();
    midnight.setUTCHours(0, 0, 0, 0);
    const { rows } = await this.#pool.query<{ total: string }>(
      "SELECT COALESCE(SUM(cost_usd), 0) AS total FROM model_calls WHERE ta_name = $1 AND at >= $2",
      [this.#taName, midnight],
    );
    return Number(rows[0]!.total);
  }
}
