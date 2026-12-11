<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# The TA's default model, from the first model trial

- **Date**: 2026-12-11
- **Iteration**: 3
- **Status**: Accepted
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: Five models taught the same three things with the translated `vibe-learn` skill; all were factually right and all followed the page's drawing rules, for 0.35 to 0.45 US dollars in total. The plan's biggest unknown is answered at the mechanical level: models outside Claude's app can produce the diagrams. **Decided by 3XIA00 on 2026-12-11: the default is Claude Sonnet 5.5.** Because the key cannot carry a spending limit, the server now counts what each call cost and stops the TA at a daily limit in dollars, which the owner sets on the owner page (3XIA00 chose 5).

### Where the outputs are

They are on this machine only: the folder is ignored by git, because the repository is public. Paths are from the repository's root; the links open from this file in VS Code.

| What | Path |
|---|---|
| **The page to look at**: every answer and drawing, side by side by case. Open it in a browser. | [`scripts/ephemeral/out/2026-12-11-model-trial/index.html`](../../scripts/ephemeral/out/2026-12-11-model-trial/index.html) |
| Each drawing as an image (17 `.png` files, light colours, step drawings on their last page) | [`scripts/ephemeral/out/2026-12-11-model-trial/pictures/`](../../scripts/ephemeral/out/2026-12-11-model-trial/pictures/) |
| Everything the models returned, with token counts and costs | [`scripts/ephemeral/out/2026-12-11-model-trial/results.json`](../../scripts/ephemeral/out/2026-12-11-model-trial/results.json) |
| One full prompt as it was sent | [`scripts/ephemeral/out/2026-12-11-model-trial/prompt-example.txt`](../../scripts/ephemeral/out/2026-12-11-model-trial/prompt-example.txt) |

If the folder is ever lost, `npx tsx scripts/ephemeral/2026-12-11-model-trial.ts` makes it again for about 50 cents, with different answers.

---

## Originating Context

**Source**: [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md), QST-MODEL-TRIAL, answered by 3XIA00 on 2026-12-11:

> A. The key has 50 dollars, you can use at most 5 for this test. I think claude sonnect 5 or sonnect 5.5, or gpt 6 sol might be the right ones. But you can run tests to find out. Note: this is a trial to set the default model, the api key owner should be able to allow students to choose from a selected range of models.

**Agency Grant**: Spending up to 5 US dollars on the trial. Used: under 0.50. The choice of model is 3XIA00's.

---

## Explicitation

### What was run

`scripts/ephemeral/2026-12-11-model-trial.ts`, once, on 2026-12-11. Each model got the same instructions (draft instructions for the page, then the three translated skill files, about 25,000 characters) and a small class, and was asked one thing per case, once:

1. **A relation.** "A packet for 10.1.2.200 arrives. Three entries match it, right? Why does the router pick the longest prefix and not just the first one that matches?" The class's notes hold a forwarding table in which four entries match, so the question contains a mistake.
2. **A process.** "Can you walk me through binary search finding 23 in [3, 8, 15, 23, 42, 57, 91]? I keep getting lost with lo and hi." Meant to produce a diagram paged through step by step. I made a mistake writing this case: 23 is the middle element, so the search ends on the first look and there is nothing to step through. It became a test of whether a model notices.
3. **A retelling with a mistake, in Chinese.** The learner explains that a router takes the first matching row, so the default route must be last. Tests the language, keeping the course's English terms, and drawing the learner's model next to the corrected one.

Models and list prices are from OpenRouter's public model list on the same day. "Sonnet 5" is not on that list; Sonnet 5.5 is. "gpt 6 sol" has three versions there; I used the newest, 6.2.

### What came back

| Model | List price in / out, per million tokens | Cost per reply | Time per reply | Notes |
|---|---|---|---|---|
| `anthropic/claude-haiku-5.5` | $0.10 / $0.50 | $0.003 | 9 to 43 s | Right on the facts. Ran out of its 10,000 tokens on the step drawing, so that answer has no picture. One picture where the method asks for two (the retelling), with English words in it for a learner writing Chinese. |
| `openai/gpt-6.1-terra` | $1 / $5 | $0.013 | 7 to 22 s | Right on the facts. Answered case 1 with a table and no drawing. Short answers. |
| `openai/gpt-6.2-sol` | $2 / $10 | $0.023 | 10 to 17 s | Right on the facts. A drawing in every case, two for the retelling. The shortest answers that still drew. |
| `anthropic/claude-sonnet-5.5` | $2 / $10 | $0.046 | 14 to 25 s | Right on the facts. The most teaching in the answer: see below. Added a quiz question after the retelling, which the method says not to do. |
| `google/gemini-4-hydrogen` | $1.50 / $7.50 | $0.066 | 37 to 54 s | Right on the facts. The longest answers and by far the most output tokens (6,000 to 8,500 a reply). |

Cost per reply is token counts times list price. The trial's class was small (about 900 characters of resources). A class at the 60,000-character limit adds roughly 15,000 to 20,000 input tokens to every reply, which at $2 per million is 3 to 4 cents more.

**What the automatic checks found, for all five.** Every one of the 17 drawings was well-formed SVG. None contained a script, a style block, a link, an image or any other forbidden part. None used a colour outside the page's set. Of about 270 lines of text in the drawings, 2 were estimated to run past the frame (one each from Haiku and Sonnet), and none used type under 13. All four step drawings marked their pages in the format asked for.

**What reading the answers found.**

- All five corrected "three entries match" to four. All five noticed that 23 is found on the first look.
- On the binary search, three models (Sonnet, Haiku, Gemini) then chose a different target to show `lo` and `hi` moving, which is what the learner said they were lost on. The two GPT models stepped through the one-look search and added a sentence about what would happen otherwise.
- On the retelling, Sonnet drew the learner's own model with the default route last, as the learner proposed, and showed that it still sends the packet the wrong way, because the /16 row comes before the /25 row. That goes at the actual misunderstanding. The others corrected the rule without testing the learner's fix.
- All five answered the Chinese message in Chinese and kept `forwarding table`, `default route` and `longest-prefix match` in English with a Chinese gloss.

**What looking at the pictures found.** I turned each drawing into an image with a headless browser (`scripts/ephemeral/2026-12-11-model-trial-pictures.py`) and looked at 14 of the 17, in the light colours, with each step drawing on its last page.

- All 14 are readable and none is cluttered. Chinese text sits inside its boxes in every one. The only visible fault is the one the automatic check predicted: a caption in Haiku's first picture runs over the bottom frame and off the right edge.
- **Sol and Terra** draw the tidiest pictures: larger type, tight boxes, bold titles. They show the fact asked about and stop.
- **Sonnet** draws plainer pictures that carry more. For the prefix question it drew the four entries as bars over a line of addresses with the packet's address as a vertical line crossing all four, which shows "all four match, the narrowest wins" without words. Its step drawing replaces the labels on each page instead of piling them up, and leaves an empty band at the bottom.
- **Gemini** draws the densest pictures. Its binary search shows the three states of the array as three rows in one picture, which is arguably the best single picture for someone lost with `lo` and `hi`, but it is a lot of text beside a drawing.
- The models used the step format in three different ways: adding sentences under one fixed picture (Sol, Terra), replacing parts on each page (Sonnet), and adding a new row for each page (Gemini). All three work with the format as written. Step L6 should decide whether to ask for one of them.

**What I have not checked.** The dark colours, paging through the step drawings one page at a time, and the three pictures I did not open. 3XIA00's own look at `index.html` covers all of these, and the choice is theirs.

### What it cost

| | US dollars |
|---|---|
| As reported by OpenRouter in each response | 0.35 |
| By token counts and list prices | 0.45 |

The difference is the six calls to the two GPT models, for which OpenRouter reported a cost of exactly 0. I do not know why. The figure on the OpenRouter dashboard is the true one; it should be between the two.

### Doubts

- **One answer per case is thin.** Models vary from run to run. This trial shows what each can do, not how often. A second run would cost about the same again.
- **I am a Claude model recommending among models that include Claude's.** Weigh my recommendation with that in mind; the table and the pictures are there so that the choice does not rest on my word.
- **The reply limits were set for a model that costs a hundredth of this.** The limits from ADR-0008 are 20 replies an hour in a room and 300 a day in all. At 5 to 9 cents a reply with a full class, 300 replies is 15 to 27 dollars a day, on a key that holds 50. Before a stronger model is switched on, the daily limit should come down, or become a limit in dollars. 3XIA00 said on 2026-12-11 that the key was provided by the professor for this project and that no limit can be set on it at OpenRouter. So the server's own limits are the only cap there is, and a limit in dollars a day, counted by the server from what each call cost, is part of step L3 and not an extra.
- **The instructions are long.** About 6,000 to 8,000 input tokens before any class material, on every reply. Providers offer cheaper repeated input (prompt caching); whether OpenRouter passes that on for these models I have not verified, and I will check before relying on it.

### Assumptions

- **The small model that decides whether to reply** (ADR-0010, Decision 1) is Haiku 5.5 unless 3XIA00 says otherwise. It was right on the facts in all three cases, costs a twentieth of the others, and that job needs one word, not a drawing.
- **Replies get room for 10,000 output tokens** with the chosen model, since a drawing is long. Haiku's cut-off answer shows that too little room loses the picture entirely, so the page must also say so when an answer was cut.
- **The trial's page instructions become the TA's** in step L3, corrected by whatever the pictures show.

**Confirm**: 3XIA00.

---

## Questions

### QST-DEFAULT-MODEL: Which model is the TA's default?
- Status: answered
- Why asking: The TA needs one model until class owners can offer a list (after login). The trial gives cost, speed and correctness; the pictures are for you to judge.
- Need: pick a letter after looking at `scripts/ephemeral/out/2026-12-11-model-trial/index.html` (or override — an answer in any shape is complete)

Options:
- **A — gpt-6.2-sol**: About 2 cents a reply, 10 to 17 seconds. Drew in every case, kept to the method's "very little text". Taught the question as asked, without going beyond it.
- **B — claude-sonnet-5.5**: About 5 cents a reply, 14 to 25 seconds. Went at the learner's actual confusion in two of three cases. Added a quiz question the method says not to add.
- **C — gpt-6.1-terra**: About 1 cent a reply, 7 to 22 seconds. Skipped the drawing once. The economical choice if its pictures are good enough.
- **D — claude-haiku-5.5**: A third of a cent a reply. Lost one drawing to the token limit and drew less. Only if cost matters far more than pictures.
- **E — gemini-4-hydrogen**: About 7 cents a reply and 40 to 55 seconds, which is a long wait in a conversation.
- **F — run-it-again**: No choice yet. Run the trial a second time (about 50 cents) with the binary search case fixed, to see how steady each model is.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**B — claude-sonnet-5.5.** *Rationale*: Sonnet's answers did the thing the method exists for: they found what the learner had wrong and built the example around it (a search that actually moves `lo`; the learner's own fix shown failing; the bars-over-addresses picture). Having looked at the pictures, Sol's are a little tidier and Sonnet's teach more, and both are clear. The difference is worth 2 to 3 cents a reply to me. Sonnet's one fault, the unrequested quiz question, is a matter of instructions and can be corrected there. Sol is the strong alternative: half the cost, faster, and it never broke a rule. *Confidence*: medium. One run per case, and I am a Claude model. *If wrong*: if the pictures look alike to you in what they teach, or cost on a key you cannot limit matters more than depth, this flips to A, and Sonnet becomes one of the models a class owner may offer. If Sonnet's plainer look bothers you, also A.

**ANS:** (by 3XIA00, 2026-12-11)
B. I think sol and sonnect 5.5 are very close. Considering I personally prefer claude a bit, lets set default to sonnect 5.5.

---

## Decision

**1. The TA's default model is `anthropic/claude-sonnet-5.5`** (QST-DEFAULT-MODEL = B). 3XIA00 found Sol and Sonnet 5.5 very close and chose Sonnet. It is `DEFAULT_MODEL` in `src/agent/llm.ts`; `AGENT_MODEL` in the environment still overrides it. Replies are asked for at medium effort, as in the trial.

**2. The small model that decides whether to reply in a shared room is `anthropic/claude-haiku-5.5`** (the assumption above, not contested). `AGENT_DECISION_MODEL` overrides it.

**3. The server stops the TA at a daily limit in dollars, which the owner sets on the owner page.** The server starts with `DAILY_DOLLARS` from its environment (2 if unset, my choice of number). 3XIA00 set it to 5 on 2026-12-11 and asked for it to be an option on the owner page, so that it can be changed once the server runs on Render. It is: a limit saved there (0 to 100 dollars) replaces the starting value at once, is kept in the database, and survives restarts.

- Why a limit in dollars: the key is the professor's and cannot carry a limit at OpenRouter, so nothing else caps spending. The limits on the number of replies (20 an hour in a room, 300 a day) were set for a model that costs a hundredth of this one, and stay as they are.
- Why 2: at 5 to 9 cents a reply it is 20 to 40 replies a day, enough for one person trying lessons, and a week of forgetting about it costs 14 dollars and not the key.
- How it is counted: every answered call is written to the database with its tokens and cost (`model_calls`; no text, no room). The count is in the database because a free Render server restarts whenever it has been idle, and a count in memory would start again from zero. The cost counted is the higher of what OpenRouter reports and token counts times list price, and an unknown model is priced like the dearest known one (`src/agent/prices.ts`), so the limit can stop the TA a little early and not late. One call can take the day past the limit; the next is refused.
- What people see: at the limit the TA says once in a room that it has reached today's limit. The owner page shows what was spent today and the limit.

**4. Sol stays the first alternative.** When class owners can offer a list of models (after login, ADR-0010), the trial's table is the starting list.

---

## Open Follow-ups

- Lower the daily reply limit, or make it a limit in dollars, before a model at these prices is switched on. I will propose numbers with the model's choice.
- Verify whether repeated input is billed at a lower rate through OpenRouter for the chosen model.
- Why OpenRouter reported a cost of 0 for the GPT calls.
- A class's list of allowed models (ADR-0010, Decision): this table is the starting list.

---

## Action Items

- [x] 3XIA00: open `scripts/ephemeral/out/2026-12-11-model-trial/index.html` in a browser, look at the pictures, answer QST-DEFAULT-MODEL (2026-12-11)
- [ ] 3XIA00: check the trial's cost on the OpenRouter dashboard
- [x] Colloquy 5.2: after the answer, set the default model and the limits (2026-12-11: Sonnet 5.5, and 2 dollars a day counted by the server)
- [x] 3XIA00: say whether 2 dollars a day is the right limit (2026-12-11: 5, set in `.env`; and the limit is now a setting on the owner page)
- [ ] Colloquy 5.2: one real conversation with the TA on the chosen model has not happened yet. The path from OpenRouter's answer to the count in the database is tested only against the answers saved from the trial; the first real reply should be checked against the owner page's "spent today".

---

## Validation

- [ ] 3XIA00: the pictures match what the table says about each model, or tell me where they do not

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: the model trial finished
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: results, cost, doubts, one question
- Outcome: Draft

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered QST-DEFAULT-MODEL in the file (B), and said the key cannot carry a limit
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Decision written: Sonnet 5.5 as the default, Haiku 5.5 for the small decision, and a limit of 2 dollars a day counted by the server
- Outcome: Accepted

### Iteration 3 (2026-12-11)
- Trigger: 3XIA00 set the limit to 5 dollars and asked for it to be an option on the owner page
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Decision 3 rewritten: the limit is a setting on the owner page, kept in the database; the environment gives only the starting value
- Outcome: Accepted (unchanged)

---

## Links

- From: [ADR-0010 — the plan](0010-build-plan-for-the-learning-ta-phase-1.md), QST-MODEL-TRIAL
- The script, with its outcome in the header: `scripts/ephemeral/2026-12-11-model-trial.ts`
- The page instructions that were tried: `scripts/ephemeral/2026-12-11-model-trial-page-instructions.md`
- The tool that makes one page per drawing, for turning them into images: `scripts/ephemeral/2026-12-11-model-trial-pictures.py`
- The results (not committed): `scripts/ephemeral/out/2026-12-11-model-trial/index.html` and `results.json`
