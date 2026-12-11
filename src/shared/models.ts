// The models the TA can answer with (ADR-0015): the owner ticks which of these the people in
// a room may choose, and which one answers by default.
//
// One list, used by the server (what a call cost, src/agent/prices.ts; what the owner may
// tick) and by the page (a model's name next to the answer it wrote). A model is on it only
// with its price, because the server's count of what was spent is the only spending limit
// the key has (ADR-0011): a model without a price here cannot be offered.
//
// Ids, names and prices are OpenRouter's, from its public model list on 2026-12-11
// (checked again with scripts/ephemeral/2026-12-11-openrouter-model-list.mjs).

export interface ModelInfo {
  /** The id OpenRouter knows the model by. */
  id: string;
  name: string;
  /** US dollars per million input tokens. */
  inputPrice: number;
  /** US dollars per million output tokens. */
  outputPrice: number;
  /** Did it teach in the model trial (ADR-0011)? The others have never been read as a TA. */
  tried: boolean;
}

export const MODELS: readonly ModelInfo[] = [
  { id: "anthropic/claude-haiku-5.5", name: "Claude Haiku 5.5", inputPrice: 0.1, outputPrice: 0.5, tried: true },
  { id: "anthropic/claude-sonnet-5.5", name: "Claude Sonnet 5.5", inputPrice: 2, outputPrice: 10, tried: true },
  { id: "anthropic/claude-opus-5.5", name: "Claude Opus 5.5", inputPrice: 4, outputPrice: 20, tried: false },
  { id: "openai/gpt-6-luna", name: "GPT-6 Luna", inputPrice: 0.1, outputPrice: 0.5, tried: false },
  { id: "openai/gpt-6.1-terra", name: "GPT-6.1 Terra", inputPrice: 1, outputPrice: 5, tried: true },
  { id: "openai/gpt-6.2-sol", name: "GPT-6.2 Sol", inputPrice: 2, outputPrice: 10, tried: true },
  { id: "openai/gpt-6.3-astra", name: "GPT-6.3 Astra", inputPrice: 8, outputPrice: 40, tried: false },
  { id: "google/gemini-4-hydrogen", name: "Gemini 4 Hydrogen", inputPrice: 1.5, outputPrice: 7.5, tried: true },
  { id: "google/gemini-4-neon", name: "Gemini 4 Neon", inputPrice: 3, outputPrice: 15, tried: false },
  { id: "google/gemini-4-carbon", name: "Gemini 4 Carbon", inputPrice: 4, outputPrice: 20, tried: false },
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
