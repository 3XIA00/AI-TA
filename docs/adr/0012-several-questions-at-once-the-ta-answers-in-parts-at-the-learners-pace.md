<!-- adr template version: "adr-madr 3.12.0" -->
<!-- kept in deliberate homage to MADR — Markdown Architectural Decision Records, the lineage this template family descends from. This is the simple-decisions form: use it when a decision needs recording, not discussion. The deliberation-native form is adr.md. Mint with `just adr "<title>" madr`. (Ruling: QST-MADR-FATE, 2026-08-13 — "keeping the template, acknowledging it, is good form.") -->

# Several questions at once: the TA answers in parts, at the learner's pace

* Status: accepted
* Deciders: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)
* Date: 2026-12-11

**TL;DR**: When a learner asks several things that need different models, the TA teaches the first in full and continues when the learner is ready, instead of shrinking every answer to fit one reply. The rule is added to the `vibe-learn` skill. The page shows bold.

Technical Story: the TA's first real conversation, on Claude Sonnet 5.5, read by 3XIA00 from three screenshots (kept out of the repository in `test_screenshots/`).

## Context and Problem Statement

In the first real conversation, one question ("what is a recursive function?") got what the method asks for: one idea, one example worked all the way through. The next message asked three things at once: what dynamic programming is, which of the two is better, and how to choose. The answer covered all three in one reply and each of them thinly:

* five new terms in one reply (dynamic programming, memoization, table, overlapping subproblems, optimal substructure);
* the Fibonacci call tree cut to two lines, followed by a total ("15 calls") that was stated and not shown;
* optimal substructure in one sentence, with no example;
* merge sort mentioned by name only.

3XIA00's reading: the model compressed where it should have split, and a learner loses the detail. In 3XIA00's own words: "when a model sees multiple questions, the vibe-learn skill should suggest model to split answer to parts so that student would not get coginitive overload."

Why it happened:

* The skill says "Better to cover fewer things, and cover that one thing fully. […] They will ask about the rest." That assumes one question at a time. When the learner has already asked three, the model must choose between answering what was asked and covering fewer things, and it answered everything briefly.
* The page instructions (mine, from step L3) said "If several messages came in since your last answer, answer them together in one reply." It was meant for one thought sent as two messages. It reads as "put everything in one reply".
* Until step L4 the TA writes plain text, and was told to keep an example to about ten lines in place of a picture.

## Considered Options

* **The learner sets the pace**: the reply says in one line what it will take and in what order, teaches the first part in full, and names what is left. The next part comes when the learner answers the small exercise or says "next".
* **The server posts several messages from one answer**: the model writes all parts at once and the server shows them as separate messages.
* **Leave it**: one reply for everything, as now.

## Decision Outcome

Chosen option: "The learner sets the pace", because splitting only lowers the load if something the learner does stands between the parts. Several messages arriving together look split and weigh the same. 3XIA00: this "is what I am thinking".

What was decided with it, all on 2026-12-11:

1. **The rule goes into the skill** (`src/agent/vibe-learn/SKILL.md`), because it is a rule of teaching and not a fact about this page. 3XIA00: "We can modify the vibe-learn skill." 3XIA00 also set down where the skill comes from: it was not copied from the Vibe Learning repository, which is an application; 3XIA00 took that as an inspiration and wrote the skill, and had already changed it before this project. `ATTRIBUTION.md` already says this, and the MIT notice stays.
2. **When to split is a test, not a number.** Questions that share one model and fit in one worked example are answered together. Questions that need different models, or where one stands on another, are answered in parts. A one-sentence answer (a yes or no, a wrong premise put right) is given at once and is not a part.
3. **Cost is not a reason against it.** Three replies in place of one cost about three times as much for that exchange and use the hourly limit sooner. 3XIA00: "I dont think we need to worry too much about the cost." 3XIA00's experience reviewing with this skill is that Opus 5.5 handled it well, and expects Sonnet 5.5 to do similarly.
4. **The page shows bold.** The model followed the skill's "put a term in bold" over the page instructions' "no Markdown", so `**term**` appeared with its asterisks. 3XIA00 agreed to make the page render it and not fight the model. Bold is shown in the TA's messages only: a person who types `2**3 and 4**5` should see what they typed.
5. **The remark that the TA's wording may differ from the course's is made once in a room**, by an instruction. 3XIA00: "if the fix is cheap, then change to once per room. Otherwise, it is acceptable for now."

### Positive Consequences

* Each part is taught as if it were the only question, which is what the method does well.
* The learner sees the order of what is coming and can skip or redirect.
* The skill gains a rule that also holds in Claude's app, if 3XIA00 carries it into the original.

### Negative Consequences

* More replies for the same questions: more cost, more waiting, and the limit of 20 replies an hour in a room is reached sooner.
* It rests on the model's judgment of "do these share one model?". It can split two small questions that belonged together, or still compress. It is an instruction, not a mechanism, and only real conversations show whether it holds.
* The English skill here now has a rule the Chinese original does not, until 3XIA00 adds it there.
* In a room with several people, the "next" that asks for the following part goes through the small model that decides whether the TA answers. It is shown the TA's offer to continue, so it should say reply; this has not been tried.

## Questions

NOT: no open questions — 3XIA00 decided each point in conversation on 2026-12-11, quoted above.

## Validation

* [ ] 3XIA00: ask the same three questions again in a new room and read the answer. Not checked by me: the change is in what the model is told, and I make no paid call without being asked to.
* [ ] 3XIA00: the rule's wording in `SKILL.md` is how you would say it; carry it into the original skill if so.

## Links

* The method: `src/agent/vibe-learn/SKILL.md`; the page's part: `src/agent/page-instructions.md`
* [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md), step L3: the TA teaches with the full method
* [ADR-0011](0011-the-tas-default-model-from-the-first-model-trial.md): the model this conversation ran on
