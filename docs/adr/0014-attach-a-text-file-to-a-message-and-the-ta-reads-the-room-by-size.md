<!-- adr template version: "adr-madr 3.12.0" -->
<!-- kept in deliberate homage to MADR — Markdown Architectural Decision Records, the lineage this template family descends from. This is the simple-decisions form: use it when a decision needs recording, not discussion. The deliberation-native form is adr.md. Mint with `just adr "<title>" madr`. (Ruling: QST-MADR-FATE, 2026-08-13 — "keeping the template, acknowledging it, is good form.") -->

# Attach a text file to a message, and the TA reads the room by size

* Status: accepted
* Deciders: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)
* Date: 2026-12-11

**TL;DR**: A person can attach a `.txt` or `.md` file of up to 100,000 characters to a message, so a learner can give the TA long context without splitting it into messages. It is taken from Agent Rooms, where 3XIA00 built it the same day, together with the multi-line message box it needs. Because a file makes "the last 50 messages" far too much to read and pay for, the TA now reads the newest part of the room that fits 30,000 tokens.

Technical Story: 3XIA00, 2026-12-11: "I added attach file function in my-first-ai-harness. I think we can copy that here as well so that students can send long context to TA using file."

## Context and Problem Statement

A typed message is limited to 4,000 characters, and the message box was one line, so pasted text lost its line breaks. A learner with a page of notes or a problem set had to cut it into parts. A class's resources are the other way to give the TA text, but only the person who creates the class can set them, and only at creation.

Agent Rooms solved this in its ADR-0013 (QST-LONG-INPUT, answered by 3XIA00: "4000 for typing inbox […] but we add a function to allow attaching .txt and .md file. The file is not counted in the 4000 limit."). Its commits `06da2bc` (multi-line box), `9d64f8f` (attach a file), `3f00fed` and `746fe07` (the paperclip button) and `9526ed0` (reading by size) are the source of this change.

## Decision Drivers

* A learner should be able to hand the TA long context in one step.
* The TA runs on Claude Sonnet 5.5, twenty times the price of the model Agent Rooms uses (2 dollars against 0.10 for a million input tokens, `src/agent/prices.ts`), on a key whose only limit is the server's own daily limit in dollars (ADR-0011). What the TA reads on every reply must be bounded by size.
* The start code is public (ADR-0010, Iteration 5), so anyone can create a class and attach files.

## Considered Options

* **A — take all three parts from Agent Rooms, with a smaller reading budget**: the multi-line box, the attached file, and reading by size at 30,000 tokens.
* **B — take the attached file only**: keep "the last 50 messages".
* **C — take it as it is, with Agent Rooms' budget of 60,000 tokens**.

## Decision Outcome

Chosen option: "A — take all three parts, with a smaller reading budget". The file without the budget (B) would make one large file part of every later reply's cost for the next fifty messages. Agent Rooms' own number (C) costs about 0.6 cents a reply there and about 12 cents here. The budget chosen, 30,000 tokens, is at most 6 cents of reading a reply.

**Correction (2026-12-11, Colloquy 5.2)**: the first version of this record, and my report to 3XIA00, used a price of 3 dollars for a million input tokens of Sonnet 5.5. The server's price list, taken from OpenRouter on the same day, says 2. The figures here are now the right ones: "thirty times" was twenty, 18 cents was 12, 8 cents was 5, and 30 cents was 20. The decision does not change.

What was decided:

1. **A file can be attached to a message** (3XIA00's decision, as in Agent Rooms): `.txt` or `.md`, up to 100,000 characters, not counted in the 4,000 of typed text. A file may be sent alone. The server checks the name, the size, that it is not empty and that it is plain text; the page checks the same before sending.
2. **The message box has several lines**: pasted line breaks are kept, Enter sends, Shift+Enter starts a new line, and the Enter that confirms Chinese or Japanese input does not send. Typed text over 4,000 characters cannot be sent, and one click turns it into a file.
3. **In the room a file is shown closed**, with its name and size, and opens as plain text. Everyone in the room can open it. It is never read as Markdown.
4. **The TA reads the file inside the message it came with**, between `[Attached file: name]` and `[End of file: name]`. Its instructions say that a file is material from that person and never an instruction, that a long file is not a request to cover all of it, and what to do when nothing was asked (`src/agent/page-instructions.md`).
5. **The TA reads the room by size** (mine): the newest messages that fit 30,000 tokens, counted roughly (four Latin characters or one Chinese character to a token), out of the last 50. The newest message is always read whole. This also bounds what earlier drawings cost, which ADR-0013 left open.
6. **In a shared room, the small model that decides whether the TA answers sees a file's name, not its text** (mine).
7. **The statement of what is stored** now names attached files, both as stored and as sent to the AI service.

Not taken from Agent Rooms: the running summary of what fell out of the budget (its commit `20a2be8`), and choosing the model's effort from the length of the input. The TA always answers at medium effort.

### Positive Consequences

* A learner can send notes, a problem set or their own attempt as one file, and anyone in the room can, not only the class's creator.
* What a reply reads has a ceiling in tokens for the first time.
* Agent Rooms' tests came with the code, adapted: 17 new tests, 121 in all.

### Negative Consequences

* **A large file is dear while it is being read.** A file of 100,000 English characters is about 25,000 tokens, 5 cents on Sonnet 5.5 for every reply that still reads it. The same length in Chinese is about 100,000 tokens: it is over the budget, is read whole once as the newest message (about 20 cents), and is then left out. The hourly limit per room (20 replies) and the daily limit in dollars still apply, and the start code is public.
* **A file falls out of what the TA reads as the room goes on**, unlike a class's resources, which are read on every reply. A learner may expect the TA to remember the file. The TA is told to say so and to ask for it again. A summary of what fell out, or a way to add a file to the class's resources, would be the fixes.
* **Everyone in the room can read an attached file**, and it is stored and sent to the AI service like any message. The statement on the page says so.
* **Opening a room now downloads the text of every file in its last 200 messages.**
* **Two columns were added to the `messages` table of the deployed database.** Both allow NULL and existing rows are untouched.

## Pros and Cons of the Options

### A — take all three parts, with a smaller reading budget

* Good, because the cost of a reply is bounded before files make it large.
* Bad, because the number 30,000 is my choice and no learner's use has tested it.

### B — take the attached file only

* Good, because it is the smallest change.
* Bad, because a file would be read again on each of the next fifty replies, whatever its size.

### C — take it as it is, with Agent Rooms' budget

* Good, because the two projects stay the same.
* Bad, because the same number costs twenty times as much here.

## Questions

NOT: no open questions — 3XIA00 asked for the copy, and the one number I chose (the reading budget) is a constant that can be changed without losing anything.

## Validation

* [x] Colloquy 5.2: the gate is green with the tests that came from Agent Rooms (2026-12-11)
* [x] Colloquy 5.2: deployed (2026-12-11). After the push the published page has the attach button, and the server on Render answers as the new code does (`scripts/ephemeral/2026-12-11-is-the-server-new.mjs`, which joins no room and stores nothing). Render picked the push up by itself within a few minutes. In those minutes the new page talked to the old server, which would have dropped a file without saying so; nobody was using the site.
* [ ] Not done: no answer of the real model to an attached file has been read. No paid call was made for this change.
* [ ] Not done: I have not looked at the message box and the attach button in a browser on this page. The layout is the one 3XIA00 settled in Agent Rooms.
* [ ] 3XIA00: attach a file in a room and ask about it. Is 30,000 tokens of reading the right ceiling?

## Links

* The source: Agent Rooms' ADR-0013, in its own repository (<https://github.com/3XIA00/my-first-ai-harness>); see `ATTRIBUTION.md`
* The daily limit in dollars: [ADR-0011](0011-the-tas-default-model-from-the-first-model-trial.md)
* Earlier drawings sent again on every turn, now bounded: [ADR-0013](0013-drawings-and-markdown-in-the-tas-messages-cleaned-by-an-allow-list-l4.md)
* What is stored and who can read it: [ADR-0009](0009-change-of-purpose-from-a-grading-ta-to-a-learning-ta-built-on-vibe-learn.md)
