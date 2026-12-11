<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# What the TA conversation is for, and who holds the grade

- **Date**: 2026-12-11
- **Iteration**: 1
- **Status**: Draft
- **Deciders**: 3XIA00 (human), Colloquy 5.2 (claude-fable-5-2)

**TL;DR**: Undecided — the founding brief asks one conversation to both prove understanding for a grade and stay low-pressure; this ADR asks who holds the grade, how the conversation can affect it, and what the TA actually looks for.

---

## Originating Context

**Source**: Human dump — the founding brief, `init-prompt.md` (commit `d018396`), quoted in full:

> I am planning to make an AI-TA harness that after students have submitted their project/homework, they can talk to the TA and prove that they understand their work and get feedback from TA. This project idea is generated because my professor lumbroso talked to me about how to give fair grades to every student while not giving high pressure so that students can have full passion and not afraid of making mistakes. So I think maybe an AI TA that talks with students, evaluate their work and ideas based on their effort and creativity and give them feedback.
>
> -- Yuzhou Shen (use 3XIA00 for ADRs citations)

**Agency Grant**: None stated. I am treating it as "structure my thoughts and surface doubts" — nothing here is decided by me.

---

## Explicitation

**What I understand**:

1. After a student submits a project or homework, they have a conversation with an AI TA about their own work.
2. The brief gives that conversation two jobs: the student *proves they understand* their work (evidence toward a grade), and the student *gets feedback*.
3. The motivation, from Prof. Lumbroso: fair grades for every student, without high pressure, so students keep their passion and are not afraid of making mistakes.
4. The proposed basis for evaluation is effort and creativity.

**The doubt this ADR exists for**: jobs 2 and 3 pull against each other. A conversation in which you must prove something to earn a grade is an oral exam, and an oral exam is a high-pressure form of assessment for many students — more so for anxious students and for students not working in their first language. The brief's goal can still be met, but only by choosing deliberately how the conversation touches the grade. The three questions below are that choice, split into parts.

**Assumptions**:

- This is for a university course with real students and, eventually, real grades.
- "Fair" means two students with the same understanding get the same outcome, regardless of how fluent or confident they sound.
- Nothing has been decided yet about whether the AI's output reaches a gradebook.

**Confirm**: 3XIA00 — correct anything above that misreads the brief.

---

## Questions

*How to answer: replace `[Fill this in]` under a question. A letter is enough; a sentence, a mix of two options, or "none of these" is just as complete.*

### QST-GRADE-AUTHORITY: After a conversation, who decides the student's grade?
- Status: unanswered
- Why asking: This sets what the AI TA produces at the end of every conversation (a summary, a proposed score, or a final score), and it decides who a student appeals to. Everything else in the design follows from it.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — evidence-only**: The AI writes a structured summary of the conversation — what the student explained well, where they were unsure, with quotes from the transcript. A human TA or instructor reads it and assigns the grade. The AI never outputs a score.
- **B — AI-proposes**: The AI proposes a score against a rubric, with its reasons. A human confirms or changes each proposed score before it counts.
- **C — AI-decides**: The AI's score is the grade. Humans step in only when a student appeals.
- **D — no-grade**: The conversation produces feedback only. The grade comes from the submission, by whatever grading the course already uses.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — evidence-only.** *Rationale*: The brief's stated goal is fairness. A language model asked to score the same transcript twice can return different scores, and it can be swayed by fluent, confident phrasing, which is not the same as understanding. A keeps the labour saving (a human reads a one-page summary instead of holding every conversation) while a person stays accountable for the grade. B looks like a middle path, but a human shown a proposed number tends to accept it; I am stating that from general knowledge of anchoring, not from anything measured on this system. *Confidence*: 0.75 — because this is reasoning from the brief's fairness goal and general knowledge of model grading; nothing has been run, and I do not know the class size. *If wrong*: if the course is too large for a human to read every summary, or a pilot shows AI-proposed scores agree with a human grader as closely as two human graders agree with each other, this flips to B.

**ANS:** (by 3XIA00)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

### QST-STAKES: How may the conversation change a student's grade?
- Status: unanswered
- Why asking: This is where "prove you understand" and "no high pressure" (both from the founding brief) are reconciled or not. If a weak conversation can lower a grade, students will prepare for it as an exam. It also depends on a purpose the brief does not state: whether the conversation is partly meant to confirm the student did the work themselves.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — can-only-help**: The grade is first set from the submission. The conversation can raise it (the student shows understanding the submission did not show) or leave it unchanged, never lower it. If a conversation suggests the student cannot explain their own work at all, that goes to a human as a separate matter.
- **B — completion-credit**: Taking part in good faith earns a fixed amount of credit. What is said affects the feedback only.
- **C — counts-both-ways**: The conversation is a scored component like an oral exam. A weak conversation lowers the grade.
- **D — retakeable**: The conversation is scored both ways, but a student may repeat it a set number of times and the best attempt counts.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — can-only-help.** *Rationale*: The brief's motivation sentence asks for students who are "not afraid of making mistakes"; under A a mistake made in conversation costs nothing, so there is no reason to fear it. B is equally low-pressure but gives up "prove that they understand" entirely. C is the oral exam the motivation argues against. *Confidence*: 0.6 — because this is a choice about values that belongs to the instructor, and I do not know whether confirming authorship is a main purpose. *If wrong*: if the main purpose is catching submissions the student cannot explain, A has no consequence for that case beyond a referral, and this flips to D.

**ANS:** (by 3XIA00)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

### QST-CRITERIA: What does the TA look for in the conversation?
- Status: unanswered
- Why asking: The founding brief says to evaluate "based on their effort and creativity". Effort is not visible in a conversation: the AI sees what a student says, not the hours they spent, so scoring effort would in practice score how well a student describes their struggle. Creativity is visible, but a tightly specified homework leaves little room for it. The answer fixes what the TA's questions are designed to draw out.
- Need: pick a letter (or override — an answer in any shape is complete)

Options:
- **A — understanding-first**: The TA looks for things a conversation can show: can the student explain why their solution works, what they tried that failed, what they would change, what happens in an unusual case. Effort and creativity are recognised in the written feedback, not scored.
- **B — effort-and-creativity-scored**: As the brief says — both are scored directly from the conversation against a rubric.
- **C — process-evidence**: Effort is judged from material submitted with the work (drafts, version history, notes), not from talk. The conversation covers understanding and creativity.
- **D — instructor-rubric**: The harness has no fixed criteria. The instructor supplies a rubric for each assignment and the TA follows it.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — understanding-first.** *Rationale*: It scores only what the conversation can actually show, which is what "prove that they understand their work" in the brief asks for, and it still lets the TA name effort and creativity where it sees them. B rewards students who talk well about working hard. *Confidence*: 0.65 — because I am reasoning about what a transcript can and cannot show, without an example assignment or rubric from the course in front of me. *If wrong*: if Prof. Lumbroso specifically wants effort to count toward the grade and the course can require drafts or version history with each submission, this flips to C.

**ANS:** (by 3XIA00)
[Fill this in]   <!-- literal placeholder — parser-significant, do not paraphrase -->

---

## Decision

Pending the three answers above. Nothing is chosen yet.

---

## Open Follow-ups

- [ ] Concern: students who cannot or should not be assessed by live conversation (anxiety, disability accommodations, language) need another route to the same credit.
- [ ] Concern: students should be told plainly what is recorded, who reads it, and how it is used before their first conversation.
- [ ] Unverified assumption: that a model's summary of a conversation is consistent from run to run. To be tested as soon as a first version exists — same transcript summarised several times, differences compared.
- [ ] Future task: once QST-GRADE-AUTHORITY is answered, define the exact output a conversation produces.

---

## Action Items

- [ ] Answer the three questions (bring them to Prof. Lumbroso if they are his to decide) - Owner: 3XIA00
- [ ] Fill the Decision section from the answers and increment the iteration - Owner: Colloquy 5.2

---

## Validation

- [ ] 3XIA00: Explicitation matches what the brief meant
- [ ] 3XIA00: Decision captured matches intent (after answers)

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: founding brief `init-prompt.md`, delivered by `pneumatic recruit`
- Contributors: Colloquy 5.2 (claude-fable-5-2)
- Changes: initial draft — explicitation of the brief and three open questions
- Outcome: Draft

---

## Links

- Related ADRs: [ADR-0002 — First deployment scope and student data](0002-first-deployment-scope-and-student-data.md)
- Source: [`init-prompt.md`](../../init-prompt.md)
