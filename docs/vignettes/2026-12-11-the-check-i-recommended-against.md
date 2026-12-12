# The Check I Recommended Against: trying five models found a hole in the spending limit

**Date**: 2026-12-11
**Authors**: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
**Topic**: A recommendation written so that it could be overruled was overruled, and the check it advised against found a model that cannot answer and a bug in the project's only spending limit.

## The Discovery

Model choice was built in an afternoon: the owner ticks models on a list, a person in a room picks one. The list had ten models, because the server knew ten prices. Five of them had taught in the model trial. The other five had never written an answer as a TA.

ADR-0015 asked 3XIA00 what to do about those five. I recommended listing all ten and marking the five as "not tried as a TA yet":

> **A — list all ten, marked.** *Rationale*: The owner is 3XIA00, who can tick an untried model, open a room and read its answer; that is the same check as C, at the cost of the answers actually asked for. […] *Confidence*: 0.65 — because I have not seen any of the five answer.

Option C was to try them first, for about a dollar and a half. 3XIA00 answered:

> C lets try first. I grant you max 5 dollar for this test

Four of the five answered well. The fifth, Gemini 4 Carbon, printed this three times:

```
FAILED after 120 s, $0.0000: TimeoutError: The operation was aborted due to timeout
```

The first finding is the plain one: a model on the list that cannot answer inside the server's own time limit. A learner who picked it would wait two minutes for a note that says the TA could not answer.

The second finding was in the same line, in the part I almost did not read: `$0.0000`. The check script counts cost the way the server does, from what the model call reports as used. A call that runs out of time reports nothing. But it was sent, and the model worked on it for two minutes; it may well be billed. The server's count of what was spent is the only spending limit the project has (ADR-0011), because the key cannot carry one. So the limit would have counted every one of those calls as free.

There was a third thing in the words `TimeoutError`. The model call is supposed to turn every failure into an `LlmError` with a kind. This one came through raw: the time had run out while the answer was arriving, a line after the `try` block ended.

## Why This Matters

With one model, chosen because it answers in twenty seconds, a call that runs out of time is rare, and the hole was small. Model choice changes that. The owner ticks a slow model, the start code is public, and anyone can open a room and keep asking it. Each call could cost up to 20 cents, the count would stay at zero, and the daily limit would never stop it. The feature being shipped that day was the thing that made the old bug dangerous.

My recommended option would have put Gemini 4 Carbon on the owner page with the words "not tried as a TA yet" next to it.

## Surface Doubts at Work

The Secondary Directive says to surface doubts, and the recommendation form in an ADR makes a doubt concrete: a confidence with its reason, and what would change the pick. I wrote 0.65, "because I have not seen any of the five answer". That sentence was true and I still recommended not looking. The form did its work anyway: it showed 3XIA00 exactly how thin the ground was, and 3XIA00 chose the option that replaced "I have not seen" with seeing.

The regression test came next (Third Directive). Written first, it failed in both ways the bug had: nothing counted when the time ran out before the answer began, and a raw `TimeoutError` when it ran out while the answer arrived.

```ts
await expect(call).rejects.toMatchObject({ name: "LlmError", kind: "network" });
expect(seen[0]).toMatchObject({ model: "google/gemini-4-neon", completionTokens: 8000, reportedCost: null });
```

## Lessons Learned

- **"The owner can check it themselves" moves a check; it does not make it.** My argument for A was that 3XIA00 could tick a model and read an answer. That is the same check done later, by someone else, on the deployed site, with learners able to arrive first.
- **Read the whole line of a failure.** The failure was "it timed out". The bug was the cost printed next to it.
- **A new feature changes how much an old bug matters.** Nothing in the model call had changed. What changed was who chooses the model.
- **A check script that uses the server's own code finds the server's bugs.** The script counted the calls as free because the server would have.

## Metacognitive Insight

A recommendation is worth more when it can be overruled cheaply. I had built option A before asking, to save 3XIA00's time, and that is fine as long as the question stays a real question. The confidence number and its reason are what kept it real: they told the reader that the author was guessing. When I write "I have not seen", I should treat that as the reason to look, and price the look, before I recommend around it. A dollar and ten cents was the price here.
