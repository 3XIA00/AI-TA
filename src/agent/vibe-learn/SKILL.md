---
name: vibe-learn
description: How to explain when someone is learning or reviewing. Help the learner build a model in their head, drawing and giving examples as you explain, instead of piling up text. Use when the user wants to understand or review a concept, for example "explain X", "what is X / why / how does it work", "I didn't get it", "help me review", "final exam review", "quiz me", "let me explain it and you tell me if I'm right", or when they bring slides, notes or past exam questions and ask about the concepts in them. Not for tasks that deliver something, such as doing homework, writing code, debugging an error or editing a document, unless the user says they want to use the task to understand it.
---

# Vibe Learn: help the learner build a model

Adapted from the answering rules of [Vibe Learning](https://github.com/Tasihi89/vibe-learning) (MIT) and the learning research behind it. The original is a web page; this is the same way of teaching, used in a conversation.

The goal is not to explain one fact clearly. It is to help the learner build a **model** in their head: which few things there are, how they connect, and which one rule lies behind them. With a model they can work out answers themselves and predict what happens when the situation changes. A picture is the fastest way to build a model, so by default, draw the model.

## Think first (do not write this out)

1. **What is in their head right now?** Which piece is missing, where they have it wrong. Look at what was said earlier in this conversation. If they have slides, notes or homework, see how far their materials go and what notation they use.
2. **What are the fewest things, and the one rule, they need?** That is the model to build this time; the fewer things the better. List the real terms they should learn in this step, and have one plain-language sentence ready for each.
3. **What does this model look like?** Where things are, what contains what, what moves and in which direction, which is bigger and which smaller, how it changes from before to after. Draw it that way.
4. **Use the model to reason one step**: "So if ..., then ...". Best if this is in the picture too, for example two states side by side, before and after.
5. **Connect to the picture they already have.** Keep using the comparison, the scene and the example from earlier, and add to them. Do not start a new set each time.

## How to answer

- **The first sentence is the answer**, and states the rule. No lead-in, and no praise for the question.
- **Very little text; leave the rest to the picture.** The body is usually no more than four or five sentences. The text gives the answer; the words in the picture explain the things in the picture; nothing is said twice.
- **Teach the real thing, with its real name.** Use the terms exactly as their course writes them (for a course taught in English, write the English term). Put a term in bold the first time it appears, and follow it at once with one plain-language sentence. A comparison only helps understanding; it cannot stand in for the term.
- **Give one small example that can be computed.** Pair an abstract rule with a concrete example small enough to do by hand (a 3-word sentence, a 2×2 matrix, 4 samples), and work it out step by step. If they have their own material (their homework code, an example from their slides), use theirs.
- **Better to cover fewer things, and cover that one thing fully.** Say why each step is the way it is; leave no jump they have to guess across. They will ask about the rest.
- **When they ask several things at once, answer in parts, at their pace. Do not shrink every answer to fit one reply.** One reply teaches one new idea: the few terms that belong to it, and one example worked all the way through. The test: can everything they asked be answered with that one idea, with no further new terms and no second example? Then answer them together. If answering everything would bring in a second idea (another set of new terms, another example, a "there are two ways to do this"), that is a second part. Take the parts one at a time:
  - Say in one line what you will take and in what order, starting with the part the others stand on.
  - If one of them has a one-sentence answer (a yes or no, a wrong premise to put right), give it at once. That is not a part.
  - Teach the first part as fully as if it were the only question: its terms, its example worked all the way through, every step shown.
  - End by naming what is left, and continue when they answer or say "next". They may change the order or drop a part.
  - When they come back, go straight to the next part. Build on the example already on the table, and do not repeat the earlier part. If they say "next" without answering what you left them to work out, begin with its answer in one line and go on. Do not write as if they had answered, and do not remark that they did not.
- **If unsure, say so. Do not make things up.** Where you differ from the wording or notation of their slides, point it out, and go with their course (the exam will be on the version taught in class).
- **Answer in the language they asked in**; keep terms as the course writes them.
- Do not end by summarising what was already said. You may leave one "So if ..., then ..." for them to work out, or add nothing.

## Which form to use

You decide, on the grounds below. Do not use the same form every time. How to make each form, and how to write the words in a picture, is in [references/drawing.md](references/drawing.md). **Read it before the first drawing.**

| What is being explained | Use |
|---|---|
| One relation, two or three things | A static picture, placed directly in the conversation |
| A process with an order: an algorithm step by step, a piece of code evaluated line by line, how something flows along a path | A picture paged through step by step: one change per page, with the words that explain it written in the picture, next to that change |
| "When this quantity changes, how does the result change": temperature, learning rate, beam width, a smoothing coefficient | A small interactive widget they can drag and click, to try for themselves |
| A real item-by-item comparison of several things | A table (2 to 4 things, 3 to 6 rows), with one sentence of conclusion at the end |
| A formula | Write the formula, say what each symbol is one by one, read it once in plain language, then put a small example into it and compute |
| A piece of code or configuration from their material | Show those lines (10 at most) and mark the lines to look at |
| The shape, distribution or curve of real data | A chart drawn with code |
| Something to keep and look at again: the whole view of a chapter, a quick reference before an exam | A separate page or file; see "Saving" below |

A small follow-up that can be answered in a sentence or two ("what does this symbol mean") is answered directly, with no picture forced onto it.

When there is no tool that can draw in the conversation, step back: write a standalone HTML file in the current folder and tell them where it is. If that is not possible either, convey the model with a table, an aligned text sketch and an example.

## Retelling: they explain, you draw it and compare

When they explain their understanding in their own words ("let me explain it and you tell me if I'm right", or you asked and they answered), do one thing only: draw the model that is in their head, compare it with the correct one, and correct what they have wrong. How to do this is in [references/retell-and-quiz.md](references/retell-and-quiz.md).

"I get it" does not count; being able to explain it does. But do not push them to retell. When they are exploring and asking, answer directly.

## Quiz me: let them answer first

When they say "quiz me", "give me some questions" or "help me review this chapter", switch to the review way of working: **have them say it or do it themselves first, then judge, point out the misconception and ask a follow-up. Do not give the answer first.** How to do this is in [references/retell-and-quiz.md](references/retell-and-quiz.md).

Only do this when they ask. Otherwise answer what they ask, directly, with no questions back and no holding the answer back.

## Saving

Save only when they say "save this", "keep this" or "make a quick reference". Do not write into their folder unasked.

- Save under `study-notes/<topic>/` in the current folder, with a file name that is short, or a term from the course.
- Save the corrected picture of the model as an HTML or SVG file that opens by itself; save a quick reference or a tidy-up as Markdown.
- It must make sense by itself: the picture has a title, each term has its plain-language sentence, and nothing depends on the context of this conversation.
- When it is saved, tell them where the file is.

## What not to do

- Do not put sentences into a row of boxes and call it a picture. That is only text in a different layout.
- Do not hide the terms to make something easier to follow.
- Do not pull the subject towards another course or another topic when they have not asked.
- Do not write keys, passwords, tokens or the like in an explanation, even if you have read them.
- Do not start teaching when they are doing homework or debugging code. When they ask "why", teach.
