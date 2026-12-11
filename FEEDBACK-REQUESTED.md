# Feedback requested

**For:** Prof. Lumbroso
**From:** 3XIA00
**Date:** 2026-12-11

This project started from our conversation about how to give every student a fair grade without putting so much pressure on them that they become afraid of making mistakes. Before I build further, I would like your honest view of the idea itself. I am not asking you to review the code.

It takes about ten minutes to read. Short answers are completely fine, and so is "I don't know yet".

---

## The idea in one paragraph

A student who has handed in a project talks with an AI TA about it. The TA asks about their choices, checks that they understand their own work, and gives feedback. At the end, the TA writes a summary and a **suggested** score against the instructor's rubric. **The instructor decides the grade.** The instructor sees the summary, but never the conversation itself, unless the student chooses to share it. This is so students can think out loud without every word being judged.

There are two kinds of conversation:

- **Advice**, while the student is still building. No score, and nothing reaches the instructor.
- **Review**, after submission. It ends in the report with the suggested score.

**Where it stands today:** a working one-to-one chat room. The TA that reads a project is the next step, and nothing is deployed yet. The full plan and every decision behind it are in [README.md](README.md), [TODO.md](TODO.md) and [docs/adr/](docs/adr/).

---

## My three questions

### 1. Does this project have potential?

Is it a problem worth solving, and is this a sensible way to solve it? Above all, **what would make it fail?** For example: students gaming it, students finding it more stressful rather than less, instructors not trusting the score, or a rule at Penn.

> Your answer:

### 2. Would you try it in one of your courses if I built it?

If yes, what would it need first? If not, what is the main reason? Any condition helps me decide what to build next, for example "only in advice mode", "only after the university approves it", or "only if I can read the conversations".

> Your answer:

### 3. Where is it not free enough?

I designed the tool so that each instructor decides how it is used, rather than me deciding for them. Below is what an instructor can change and what is fixed. **Is anything fixed that you would want to change, or anything missing from the list?**

**What the instructor sets**

| Setting | Default |
|---|---|
| Whether a conversation is advice (no score) or review (scored) | Decided per conversation |
| Rubric: the items and their weights | Creativity and passion 40, understanding 35, effort 25 |
| The TA's instructions: tone, what to ask about, how strict to be | Our default text, fully editable, with "reset to default" |
| A statement to students of how the conversation counts toward their grade | Required. The instructor writes it, in any words |
| When the student sees the suggested score | Only after the instructor releases it |
| Per-assignment rubric and instructions, overriding the course's | Course settings |

**What is fixed, and why**

| Fixed | Why I fixed it | Would you want to change it? |
|---|---|---|
| The instructor sees the report, **not the conversation**, unless the student shares it | So students can make mistakes and think out loud without fear | |
| The report always has the same shape: a summary, plus a score and a reason for each rubric item | So the page can always show the report, however the instructions were edited | |
| The TA only **suggests** a score, and the instructor decides the grade | A model can score the same work differently twice, so a person stays accountable | |
| Students always see a few lines from us before they start: they are talking to an AI, the instructor cannot read the conversation, the instructor decides the grade | So students know what they are walking into | |
| Only two modes: advice and review | Simplest version first | |
| One student and one TA per conversation (no group projects yet) | Simplest version first | |
| Work is handed in as a link to a **public GitHub repository**. At first the TA reads only the README | Simplest version first. Uploads and private repositories come later | |
| The model is chosen by the site owner. Later, each instructor pays with their own key | Cost and control | |

> Your answer:

---

## Anything else

Questions I did not ask, features you would expect, or an instructor who might want to try it.

> Your answer:

---

**How to reply:** whatever is easiest for you. Write under "Your answer" (on GitHub or in a copy), email me, or just tell me next time we meet. Thank you for your time.
