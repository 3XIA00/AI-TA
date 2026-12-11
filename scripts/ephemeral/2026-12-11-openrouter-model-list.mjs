// Context (ADR-0015, model choice): the owner will tick which models learners may choose,
// from the models the server knows a price for (src/agent/prices.ts). Before offering ten
// model ids on a page, check each against OpenRouter's public model list: does the id exist,
// what is it called, and are the prices in our list still the list prices?
//
// It reads one public address, sends no key and nothing about this project, and costs nothing.
//
// Used on 2026-12-11: all ten ids exist, and all ten prices are the same as ours. The names
// in src/shared/models.ts are OpenRouter's without the company in front. Recorded in ADR-0015.
// It can be run again whenever the prices may have changed: a line "PRICE" or "MISSING"
// means src/shared/models.ts needs a change.
//
// Run:  node scripts/ephemeral/2026-12-11-openrouter-model-list.mjs
import { LIST_PRICES } from "../../src/agent/prices.ts";

const res = await fetch("https://openrouter.ai/api/v1/models", { headers: { "User-Agent": "generic-client" } });
if (!res.ok) {
  console.error(`OpenRouter answered ${res.status}`);
  process.exit(1);
}
const { data } = await res.json();
const byId = new Map(data.map((m) => [m.id, m]));
const perMillion = (perToken) => Math.round(Number(perToken) * 1e6 * 1000) / 1000;

for (const [id, [input, output]] of Object.entries(LIST_PRICES)) {
  const m = byId.get(id);
  if (!m) {
    console.log(`MISSING  ${id}`);
    continue;
  }
  const [listIn, listOut] = [perMillion(m.pricing?.prompt), perMillion(m.pricing?.completion)];
  const same = listIn === input && listOut === output;
  console.log(
    `${same ? "ok      " : "PRICE   "} ${id}  "${m.name}"  ours ${input}/${output}  theirs ${listIn}/${listOut}  context ${m.context_length}`,
  );
}
