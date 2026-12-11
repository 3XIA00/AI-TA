# Feedback requested

**For:** Prof. Lumbroso
**From:** 3XIA00
**Date:** 2026-12-11 (rewritten the same day, after the project's purpose changed)

After we talked, I changed what this project is. It began as a TA that helps an instructor grade. But the thinkathon is for building something I actually want, so it is now a TA that helps a student **learn and review** course content, or content not covered in class. It gives no grade. The first version of this page asked you about the grading design; please ignore it.

Before I build further, I would like your honest view of the new idea. I am not asking you to review the code.

It takes about ten minutes to read. Short answers are completely fine, and so is "I don't know yet".

---

## The idea in one paragraph

Anyone can create a **class**: a name and, if they want, what they are studying from (pasted notes, a syllabus, a problem set, a public GitHub repository). Everyone with the class's link shares one room with an AI TA that teaches from those materials. The TA follows a method I wrote for my own studying, called `vibe-learn`: give the answer first, build a model of the idea in the learner's head, use the course's own terms, work one small example by hand, draw a picture when the thing has a shape, and quiz only when asked. Nothing is scored and nothing is reported to anyone.

**Where it stands today:** it works, and it is deployed at <https://3xia00.github.io/AI-TA/>.

- A class can be created and its room works for several people at once.
- The TA teaches with text and with drawings, on Claude Sonnet 5.5, which I chose after trying five models on the same three lessons.
- When a learner asks several things at once, the TA teaches one idea in full and offers the next, so the answer is not squeezed.
- What has been checked: one real conversation of mine, and about thirty answers to test questions that were read one by one. That is thin. My own real lessons on the deployed page are the next step.
- Not built yet: memory of what a learner was taught and got wrong, pictures that are paged through step by step, and login.

**To try it:** open the page, choose a name for a class, and give this start code:

<!-- 3XIA00: replace the words between the backticks with the start code. This file is public
     on GitHub once pushed: whoever reads it can then create classes with the code. -->

> **Start code:** `PUT THE START CODE HERE`

The TA answers while I have it switched on, because every answer costs a few cents on the key I was given for this project. If it stays silent, tell me and I will switch it on.

The full plan and every decision behind it are in [README.md](README.md), [TODO.md](TODO.md) and [docs/adr/](docs/adr/).

---

## My three questions

### 1. Does this project have potential?

Is it a problem worth solving, and is this a sensible way to solve it? Above all, **what would make it fail?** For example: the TA teaching something wrong with confidence, students using it in place of thinking, its wording differing from the course's, instructors not wanting their materials in it, or the cost of the model.

> Your answer:

### 2. Would you use it, or point your students to it, in one of your courses?

If yes, what would it need first? If not, what is the main reason? Any condition helps me decide what to build next, for example "only with my own materials loaded", "only if I can see what students ask", "only if nobody can see what a student asks", or "only with login through the university".

> Your answer:

### 3. Where is it not free enough?

I want the person who creates a class to decide how it is used, rather than me deciding for them. Below is what can be set today and what is fixed. **Is anything fixed that you would want to change, or anything missing from the list?**

**What the person who creates a class sets**

| Setting | Today |
|---|---|
| The class's name | Any |
| What the TA teaches from | Pasted text, or a public GitHub repository whose README is read once. A class can also start empty. Set when the class is created; it cannot be changed afterwards yet. |
| Who is in the room | Whoever they give the link to |

**What the person who runs the site sets** (me, today)

| Setting | Today |
|---|---|
| Who may create a class | Anyone with the start code |
| Whether the TA answers | A switch, off by default |
| How much the TA may spend in a day | A limit in dollars. The TA stops for the day when it is reached. |
| The model | Claude Sonnet 5.5 for everyone |

**What is fixed, and why**

| Fixed | Why I fixed it | Would you want to change it? |
|---|---|---|
| The teaching method: answer first, one model, the course's terms, one small worked example, a quiz only when asked | It is the way I learn best, and the reason I wanted to build this | |
| No grade, no score, and nothing reported to an instructor | So a student can be wrong without it counting | |
| One room for each class, which everyone with the link can read and write in | Simplest version first. Private rooms and study groups come later | |
| No login. A person is the name they type | Simplest version first. Login comes after this phase | |
| The class's creator cannot write their own instructions for the TA (tone, what to stress, what not to answer) | Not built. I do not know yet whether it is wanted | |
| The TA does not remember a learner from one visit to the next | Memory is planned for this phase but not built | |
| Materials are text or a public GitHub repository. No PDF, slides or images | Simplest version first. PDF upload is the first thing after this phase | |
| Everyone uses one model, on one key. Later, each class runs on its creator's key, and a learner chooses among the models the creator allows | Cost and control | |
| A class cannot be deleted from the page. The page says what is stored and whom to ask | Not built | |

> Your answer:

---

## Anything else

Questions I did not ask, features you would expect, or someone who might want to try it.

> Your answer:

---

**How to reply:** whatever is easiest for you. Write under "Your answer" (on GitHub or in a copy), email me, or just tell me next time we meet. Thank you for your time.
