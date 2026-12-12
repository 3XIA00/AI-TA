<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# Model choice: the owner offers models, each person in a room chooses one

- **Date**: 2026-12-11
- **Iteration**: 2
- **Status**: Implemented
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: On the owner page the owner ticks which models may be used and which is the default; in a room a person picks one of them for the answers to their own messages, and each answer names the model that wrote it. 3XIA00 answered both questions on 2026-12-11: each person's own choice for now (the room's creator will choose once login exists), and the five untried models were tried first, which took one of them off the list and found a hole in the daily limit.

---

## Originating Context

**Source**: Human request in conversation, 2026-12-11, after the attach-file change was deployed.

> "For the next step, I would like to allow admin and users to swich models. For admin: choose the pickable models, for user: choose a specific model for answer. If you have any question, feel free to ask in adrs"

Earlier, in ADR-0010 (QST-MODEL-TRIAL), 3XIA00 had placed this after phase 1, together with login and a model key per class: "this is a trial to set the default model, later I would like to have a box for the key owner to set the valid models that can be selected by the students". The work list also held the line "whether model choice moves into phase 1" for 3XIA00. This request answers it: model choice comes now, before login, with the one key the project has.

**Agency Grant**: Build it; ask questions in the ADR.

---

## Explicitation

**What I understand**:

1. **The admin chooses the models that can be picked.** "Admin" is whoever has the owner page's password, which today is 3XIA00. There is one model key for the whole site, so there is one list for the whole site, not one per class.
2. **A user chooses a specific model for the answer.** A person in a room picks one model from the owner's list, and the TA's answers to them are written by that model.
3. **The server's own limits stay the only cap on spending** (ADR-0011): the key is the professor's and cannot carry a limit, and the start code is public. A dearer model reaches the daily limit sooner; it cannot pass it.

**Assumptions**:

- The small model that decides, in a shared room, whether the TA answers at all stays Claude Haiku 5.5. Nobody chooses it.
- A model can be offered only if the server knows its price, because the daily limit counts each call by its model's price. So the owner chooses from a fixed list of ten models and cannot type a new model's name.
- Until the owner saves a list, nothing changes: one model (Claude Sonnet 5.5) answers and no picker is shown.

**Confirm**: 3XIA00, by answering the two questions below.

---

## Questions

### QST-WHOSE-CHOICE: In a room with several people, whose choice of model applies?
- Status: answered
- Why asking: In phase 1 a class has one room, and everyone with the link is in it together. So "a user chooses a model" needs a rule for a room with two or more people. It decides where the choice is stored and what the picker in the room means. I built option A so that the work could go on; changing to B or C is a small change (about forty lines and their tests), and nothing is pushed.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — each person's own**: Every person in the room has their own picker. The TA's answer to a message is written by the model that the message's author chose; a person who never chose gets the owner's default. Each answer shows the model's name, so everyone sees which model wrote what. When the TA answers messages from two people at once, the newest message's author decides. The choice is kept for that person in that room, also after a reload. **This is what is built.**
- **B — one for the room**: The room has one model. Anyone in the room can change it, everyone sees the change, and all later answers in the room use it. Simple to explain; but one person can change the model in the middle of another person's lesson.
- **C — per message**: No stored choice. A picker next to the Send button applies to that one message. Good for comparing models on the same question; a person who always wants one model must keep it selected (the page would remember the last one).

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — each person's own.** *Rationale*: 3XIA00's words were "for user: choose a specific model for answer", which reads as each user choosing for their own answers. In phase 1 everyone in a class shares one room (ADR-0010), so with B one learner switching to a cheap model changes the lesson of the learner next to them, and with a dear model spends the shared daily limit for everyone's answers, not only their own. A also stays the same when private rooms arrive after phase 1: a room with one person has one choice. *Confidence*: 0.7 — because the reasoning is from the plan and the wording, not from use: no two people have yet shared a room on the deployed page. *If wrong*: if 3XIA00 wants a class to compare answers of one model together, or finds that answers by different models in one conversation confuse learners, this flips to B.

**ANS:** (by ⟦HUMAN-NAME⟧)
I think A for now. Once we deployed login, we can have a structure like: professor(class owner) provides api key and controls available models, system prompts, course resources etc. students(emails in white list) can login and bind the class token to the account and create a room(which belongs to the class). The creator of the room(lets say student A) is the owner who can choose the model for this whole room. If A want to have a group study with B and C(they must also be in the class white list), A can share the room like with them. B and C can talk to everyone including the TA in the room but they cannot change the model.

---

### QST-UNTRIED-MODELS: Five of the ten models have never been read as a TA. Offer them anyway?
- Status: answered
- Why asking: The server knows prices for ten models, so the owner page lists ten. Only five taught in the model trial (ADR-0011): Claude Haiku 5.5, Claude Sonnet 5.5, GPT-6.1 Terra, GPT-6.2 Sol and Gemini 4 Hydrogen. The other five (Claude Opus 5.5, GPT-6 Luna, GPT-6.3 Astra, Gemini 4 Neon, Gemini 4 Carbon) exist at OpenRouter at the listed prices, which I checked today without cost, but nobody has read an answer or a drawing from them under the TA's instructions. Whether they follow the drawing rules is unknown.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — list all ten, marked**: The owner page lists all ten, and the five untried ones carry the words "not tried as a TA yet". The owner decides what to tick. Nothing is spent. **This is what is built.**
- **B — list only the five tried**: The other five are not shown until someone has tried them. Safest for learners; the owner cannot offer Opus or Astra until then.
- **C — try the five first**: A live check like the trial: each untried model answers the trial's three cases, and I read the answers and drawings. It needs a spending allowance from 3XIA00; I estimate 1.50 US dollars, most of it for GPT-6.3 Astra (about 20 cents a reply) and Claude Opus 5.5 (about 10 cents a reply). Then the list shows what was found.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — list all ten, marked.** *Rationale*: The owner is 3XIA00, who can tick an untried model, open a room and read its answer; that is the same check as C, at the cost of the answers actually asked for. The page already handles a bad drawing: one that is broken or cut off is replaced by a note, never shown half-built (ADR-0013). *Confidence*: 0.65 — because I have not seen any of the five answer; the page's safety is tested, the teaching quality is not. *If wrong*: if 3XIA00 plans to offer the list to learners before trying each ticked model, this flips to C, so that learners do not find out first.

**ANS:** (by ⟦HUMAN-NAME⟧)
C lets try first. I grant you max 5 dollar for this test

---

## Decision

### Context

One model answered every message: the default from the model trial, set in the server's code or its environment. Changing it needed a restart, and a learner could not choose at all.

### What is built

1. **One list of models** (`src/shared/models.ts`): nine models (ten before the check below) with their names and prices, from OpenRouter's public list on 2026-12-11, and for each a line that says what reading its answers as a TA found. The server's price list (`src/agent/prices.ts`) is now made from it, so a model cannot be offered without a price.
2. **The owner page** has a table "Models": a tick box "offered" and a "default" button for each model, with its price and, under its name, what three test answers cost and showed. The default is always offered. Saving takes effect at once, without a restart, and open rooms are told.
3. **The server refuses** a list with a model it does not know, an empty list, and a default that is not on the list. What is stored always makes sense together.
4. **In a room** a small picker appears in the header when two or more models are offered. It names the default. A person's choice is stored with their place in the room, so it survives a reload.
5. **Which model answers** (QST-WHOSE-CHOICE, built as A): the choice of the person who wrote the newest of the messages being answered. A choice the owner has since removed counts as no choice, and the default answers.
6. **Each answer is stored with the model that wrote it** and the room shows the model's name next to "TA". The TA's notes about limits carry no model.
7. **A call is counted at its own model's price.** The model call takes the model for that call and reports the same model to the count of what was spent.
8. **A server that gets this code changes nothing by itself**: until the owner saves a list, the offer is the one model it started with, and no picker is shown. The only visible change is the model's name next to each new answer.

### The five untried models, tried (QST-UNTRIED-MODELS = C, 2026-12-11)

3XIA00: "C lets try first. I grant you max 5 dollar for this test". Each of the five answered the model trial's three questions (a relation, a process step by step, a retelling with a mistake in Chinese) with the server's prompt and settings of today. I read every answer and looked at the pages of four models as the room shows them (`scripts/ephemeral/2026-12-11-untried-models-check.tsx`; its answers and pictures are under `scripts/ephemeral/out/`, which is not committed).

| Model | Time per reply | Cost per reply | What was seen |
|---|---|---|---|
| Claude Opus 5.5 | 25 to 50 s | 9 to 16 cents | Right on the facts. The best teaching of the five: it said that 23 is found at once, then searched for 42 so that `lo` and `hi` move, in three steps in one drawing. It corrected "three entries match" to four, and ended each answer with a question. The clearest drawings. |
| GPT-6.3 Astra | 12 to 16 s | 9 to 11 cents | Right on the facts. Clean drawings, well laid out. More text than the method asks for, with headings. It found 23 on the first step and did not show `lo` and `hi` moving; it offered another search instead. |
| GPT-6 Luna | 6 to 16 s | under 1 cent | Right on the facts. Short answers. Same weakness on the binary search. In its drawings one label overlaps another, and dark text on the accent colour is hard to read. |
| Gemini 4 Neon | 58 to 72 s | 12 to 14 cents | Right on the facts, and it also chose another target to show `lo` and `hi` moving. But that answer used all 8,000 tokens and stopped inside its drawing; the page showed its note in place of the drawing, as designed. Most of what it writes is thinking: 6,900 tokens for an answer of 3,100 characters. |
| Gemini 4 Carbon | none | not known | It did not answer within the server's 120 seconds, three times out of three. |

What changed because of it:

1. **Gemini 4 Carbon is off the list.** A model that cannot answer within the server's time limit cannot be offered. It can come back when calls have settings per model (TD-8). This is mine; it is one line in `src/shared/models.ts` to put it back.
2. **The list says what was found.** The mark "not tried as a TA yet" is gone: each of the nine models has a line with its time, its cost and what its answers showed, from this check or from the trial (ADR-0011), and the owner page shows it under the model's name.
3. **A bug in the daily limit was found and fixed.** A call that runs out of time has been sent, and the model has been working, so it may be billed; but the server recorded nothing for it, so the daily limit counted it as free. With one model this was rare. With model choice, a room that kept asking a slow model could spend without the only limit there is noticing (ADR-0011). Now such a call is counted at the most it can have cost (all the tokens it was allowed to write), which errs on the high side like the rest of the count. A call that never reached OpenRouter is still not counted. Regression tests are in `src/agent/llm.test.ts`; they failed before the fix.
4. **What the check cost**: 1.10 US dollars counted for the twelve answers. The three calls to Gemini 4 Carbon were counted as 0 by the script, which had the same bug; if OpenRouter billed them, they add at most 0.60. So between 1.10 and 1.70 of the 5 dollars allowed. The OpenRouter dashboard has the true figure.

Not checked: the pages in dark (the cleaner allows only the page's own colours, which were checked in dark for ADR-0013); a second answer from each model in the same conversation; and whether a longer time limit would let Gemini 4 Carbon answer.

### After login: the room's creator chooses (3XIA00, 2026-12-11)

In the answer to QST-WHOSE-CHOICE, 3XIA00 chose A "for now" and described how this should work once login exists. It is the direction for the work after phase 1, not built now:

- **The professor owns the class.** The class's owner provides the model key and controls the models that can be used, the system prompts, the course resources, and so on.
- **Students are on a list.** Students whose email addresses are on the class's list log in and bind the class's token to their account.
- **A student creates a room, and the room belongs to the class.** Its creator is the room's owner and chooses the model for the whole room.
- **Group study by sharing the room.** The room's owner can share the room's link with other students, who must also be on the class's list. They can talk with everyone in the room, the TA included, but they cannot change the model.

So after login the rule becomes option B's shape, one model for the room, with one difference: only the room's creator can change it. Today's rule (each person's own) is for phase 1, where a class has one room that everyone shares and nobody owns. What is stored today fits both: the choice is kept with a participant, and a room's model can be read from its creator's choice.

Things this leaves to decide when that work starts (my notes, not questions yet): a professor who controls the system prompts is new, since ADR-0009 dropped editable instructions with the grading design; "class token" and the list of email addresses need a design; and the owner page's list of models moves from the site to the class.

### Not decided by me

Mine, and easy to change: the picker sits in the room's header; the model's name is shown next to every new answer, also when only one model is offered; learners see names and not prices (the owner sees prices).

### Consequences

- **A dearer model spends the shared daily limit faster.** A reply with a drawing is about 9,000 tokens read and 2,000 to 3,000 written: about 4 to 5 cents on Sonnet 5.5, about 10 cents on Opus 5.5, about 20 cents on GPT-6.3 Astra. A full reading budget (30,000 tokens, ADR-0014) costs 6 cents to read on Sonnet and 24 cents on Astra. The start code is public, so anyone can make a class and choose the dearest model the owner ticked. The daily limit and the 20 replies an hour per room still hold; the owner's list is the control.
- **Every model gets the same room to write: 8,000 tokens.** In the trial Gemini 4 Hydrogen wrote 6,000 to 8,500 tokens a reply, so some of its answers will be cut off here, and a cut-off drawing is replaced by a note. The check confirmed it for Gemini 4 Neon: one answer of three was cut off. A limit per model would fix it (TD-8).
- **A slow model's failures now count dear.** A call that runs out of time is counted at the most it can have cost, so a model that often runs out of time reaches the daily limit quickly. That is the safe direction, and it is why Gemini 4 Carbon is not offered.
- **One conversation can hold answers by several models.** Each model reads the earlier answers as its own. The name next to each answer is how people tell them apart.
- **When the TA answers two people at once, one of them gets the other's model.** The newest message's author decides. The name next to the answer shows it.
- **Two columns were added** (`messages.model`, `participants.model`). Both allow NULL, and existing rows are untouched. Old answers show no model.
- **The owner cannot add a model that is not on the list.** A new model needs a line in `src/shared/models.ts` with its price.

---

## Action Items

- [x] Build the owner's list, the picker in the room, the model per answer, and the tests - Owner: Colloquy 5.2 (2026-12-11)
- [x] Answer QST-WHOSE-CHOICE and QST-UNTRIED-MODELS - Owner: 3XIA00 (2026-12-11: A for now; C, with at most 5 dollars)
- [x] Try the five untried models, read the answers, put what was found on the list - Owner: Colloquy 5.2 (2026-12-11)
- [x] Count a call that runs out of time, with regression tests - Owner: Colloquy 5.2 (2026-12-11)
- [x] Push (3XIA00, 2026-12-11: "Lets finish building this step then push to github"): the page is republished and the server adds the two columns - Owner: Colloquy 5.2 (2026-12-11)
- [ ] On the deployed owner page, tick the models to offer - Owner: 3XIA00

---

## Validation

- [x] Colloquy 5.2: the gate is green, 132 tests, 11 of them new for this change: 8 for model choice and 3 for the call that runs out of time (2026-12-11)
- [x] Colloquy 5.2: all ten model names exist at OpenRouter at the listed prices (`scripts/ephemeral/2026-12-11-openrouter-model-list.mjs`, a free read of its public list)
- [x] Colloquy 5.2: the real service answers when a model is named for the call, for four models other than the default (the check above, 2026-12-11). Through the script, which uses the server's model call; not yet through a room on the deployed server.
- [x] Colloquy 5.2: deployed (2026-12-11). After the push the publishing run on GitHub succeeded, the published page contains the picker, and the server on Render answers as the code with model choice does (`scripts/ephemeral/2026-12-11-is-the-server-new.mjs`, which joins no room and stores nothing). The owner has saved no list yet, so one model answers and no picker shows.
- [x] 3XIA00 looked at the picker and the owner's table on the deployed site (2026-12-11): "The model selection UI is correct, but I havent tested every model manually yet." I have not seen them in a browser myself.
- [ ] Not possible for us: checking the cost of the model check, or the server's count, against the OpenRouter dashboard. The key is the professor's, and only he can see it (3XIA00, 2026-12-11).
- [x] 3XIA00: answered both questions (2026-12-11)

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00's request in conversation
- Contributors: 3XIA00, Colloquy 5.2
- Changes: the record written; the feature built on the recommended options so that the questions cost 3XIA00 an accept or an override
- Outcome: `Partially Implemented` — built and tested locally, not pushed, two questions open

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered both questions and said: "Lets finish building this step then push to github."
- Contributors: 3XIA00, Colloquy 5.2
- Changes: QST-WHOSE-CHOICE = A for now, with 3XIA00's structure for rooms after login written down. QST-UNTRIED-MODELS = C, against my recommendation of A: the five models were tried for 1.10 to 1.70 dollars. Gemini 4 Carbon came off the list; each model on the list now carries what was found; and a call that runs out of time is now counted by the daily limit.
- Outcome: `Partially Implemented → Implemented`

---

## Links

- Related ADRs: [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md) (the plan; model choice was after phase 1), [ADR-0011](0011-the-tas-default-model-from-the-first-model-trial.md) (the trial, the default, the daily limit), [ADR-0013](0013-drawings-and-markdown-in-the-tas-messages-cleaned-by-an-allow-list-l4.md) (a bad drawing becomes a note), [ADR-0014](0014-attach-a-text-file-to-a-message-and-the-ta-reads-the-room-by-size.md) (the reading budget)
- Related code: `src/shared/models.ts`, `src/server/settings.ts`, `src/server/ta.ts`, `src/server/app.ts`, `src/client/Admin.tsx`, `src/client/App.tsx`
