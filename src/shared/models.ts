// The models the TA can answer with (ADR-0015): the owner ticks which of these the people in
// a room may choose, and which one answers by default.
//
// One list, used by the server (what a call cost, src/agent/prices.ts; what the owner may
// tick) and by the page (a model's name next to the answer it wrote). A model is on it only
// with its price, because the server's count of what was spent is the only spending limit
// the key has (ADR-0011): a model without a price here cannot be offered.
//
// Ids, names and prices are OpenRouter's, from its public model list on 2026-12-11
// (checked again with scripts/ephemeral/2026-12-11-openrouter-model-list.mjs). Every model
// here has answered as a TA and been read (the `found` line says what was seen).

export interface ModelInfo {
  /** The id OpenRouter knows the model by. */
  id: string;
  name: string;
  /** US dollars per million input tokens. */
  inputPrice: number;
  /** US dollars per million output tokens. */
  outputPrice: number;
  /**
   * What reading its answers as a TA found, for the owner who decides whether to offer it:
   * three answers each, in the model trial (ADR-0011) or in the check of the models that
   * trial left out (ADR-0015). All were right on the facts. Times and costs are for one
   * reply with a drawing, on those days' prompts.
   */
  found: string;
}

export const MODELS: readonly ModelInfo[] = [
  {
    id: "anthropic/claude-haiku-5.5",
    name: "Claude Haiku 5.5",
    inputPrice: 0.1,
    outputPrice: 0.5,
    found: "Under 1 cent, 9 to 43 s. Ran out of room on a step-by-step drawing once.",
  },
  {
    id: "anthropic/claude-sonnet-5.5",
    name: "Claude Sonnet 5.5",
    inputPrice: 2,
    outputPrice: 10,
    found: "About 5 cents, 14 to 25 s. Builds the example around what the learner got wrong.",
  },
  {
    id: "anthropic/claude-opus-5.5",
    name: "Claude Opus 5.5",
    inputPrice: 4,
    outputPrice: 20,
    found: "9 to 16 cents, 25 to 50 s. The clearest drawings; teaches what the learner was lost on and ends with a question.",
  },
  {
    id: "openai/gpt-6-luna",
    name: "GPT-6 Luna",
    inputPrice: 0.1,
    outputPrice: 0.5,
    found: "Under 1 cent, 6 to 16 s. Short answers; some labels in its drawings are hard to read.",
  },
  {
    id: "openai/gpt-6.1-terra",
    name: "GPT-6.1 Terra",
    inputPrice: 1,
    outputPrice: 5,
    found: "About 1 cent, 7 to 22 s. Short answers; sometimes a table where a drawing was wanted.",
  },
  {
    id: "openai/gpt-6.2-sol",
    name: "GPT-6.2 Sol",
    inputPrice: 2,
    outputPrice: 10,
    found: "About 2 cents, 10 to 17 s. A drawing in every answer, little text.",
  },
  {
    id: "openai/gpt-6.3-astra",
    name: "GPT-6.3 Astra",
    inputPrice: 8,
    outputPrice: 40,
    found: "9 to 11 cents, 12 to 16 s. Clean drawings; more text and headings than the method asks for.",
  },
  {
    id: "google/gemini-4-hydrogen",
    name: "Gemini 4 Hydrogen",
    inputPrice: 1.5,
    outputPrice: 7.5,
    found: "About 7 cents, 37 to 54 s. The longest answers; one can be cut off before it ends.",
  },
  {
    id: "google/gemini-4-neon",
    name: "Gemini 4 Neon",
    inputPrice: 3,
    outputPrice: 15,
    found: "12 to 14 cents, about a minute. One answer of three was cut off and lost its drawing.",
  },
  // Not on the list: google/gemini-4-carbon ($4 / $20). In the check of 2026-12-11 it did not
  // answer within the server's 120 seconds, three times out of three, so it cannot be offered
  // until calls have settings per model (ADR-0015, docs/TECHNICAL-DEBT.md TD-8).
];

export function isKnownModel(id: string): boolean {
  return MODELS.some((m) => m.id === id);
}

/** A model's name for people; its id when the list does not know it (an older message, say). */
export function modelName(id: string): string {
  return MODELS.find((m) => m.id === id)?.name ?? id;
}

/**
 * What a room's page is told about models (ADR-0015): the ones a person there may choose,
 * and the one that answers a person who has not chosen. `defaultModel` is always in `offered`.
 */
export interface ModelOffer {
  offered: string[];
  defaultModel: string;
}
