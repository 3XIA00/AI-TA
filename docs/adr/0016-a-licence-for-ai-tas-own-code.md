<!-- adr template version: "adr 3.12.0" -->
<!--
adr teaching map: the example is not the teaching — these are the up-links from this file to what teaches its form; load them rather than winging it. (Sibling: the template-version marker dates the mold this file was minted from.)
  skill: adr-authoring
  mcp: adrs4ai
  plugin: adr@adrs4ai
-->

# A licence for AI-TA's own code

- **Date**: 2026-12-11
- **Iteration**: 3
- **Status**: Implemented
- **Deciders**: 3XIA00 (decides), Colloquy 5.2 (claude-fable-5-2; laid out the choices)

**TL;DR**: AI-TA's own work is under the Apache License 2.0 since 2026-12-11, so the whole repository has one licence; 3XIA00 chose it from six kinds set out here, said the work is his alone to license, and is named in `NOTICE` by his real name with "(3XIA00)". Two citation files that still described the template were removed at 3XIA00's word.

---

## Originating Context

**Source**: Conversation, 2026-12-11. 3XIA00 wanted a guide for people who deploy their own version of the project ([`DEPLOY.md`](../../DEPLOY.md)). I said the licence was undecided and that such a guide should be able to say what people are allowed to do. 3XIA00:

> About the licence part, please make an adr talking about the pros and cons of each type relating to this project.

Before that, the open item in `TODO.md`: "Choose a licence for AI-TA's own code. The `LICENSE` file is the template's."

**Agency Grant**: Lay out the choices. The choice is 3XIA00's.

---

## Explicitation

**What I understand**:

1. **What a licence does.** Without one, the law's default applies: all rights stay with the author. People may read the code on GitHub and fork it there (GitHub's terms allow that much), but nobody has permission to change it, run a changed copy, or pass it on. A licence is the author's written permission, with conditions.
2. **Why it matters now.** `DEPLOY.md` tells people how to run their own copy. Without a licence it invites something they have no permission to do.
3. **What the question covers.** Everything in this repository that is AI-TA's own: the application code under `src/`, the design record (`docs/adr/0001` onward), the vignettes, the guides, and the English `vibe-learn` skill in `src/agent/vibe-learn/`. It does not cover the files that came from the template.

**What is already fixed, whatever is chosen** (each checked in the repository today, except where I say otherwise):

- **The template's files stay under Apache-2.0.** `LICENSE` is the Apache-2.0 text and `NOTICE` names "Jérémie Lumbroso and the ADRs4AI crews". Those files (`docs/adr/templates/`, `docs/inbox/`, `.claude/skills/`, `scripts/`, the `justfile`, and others listed in `ATTRIBUTION.md`) keep that licence and that notice. The template says its licence covers the template only, not projects made with it (quoted in Agent Rooms' `ATTRIBUTION.md`).
- **The application code began as Agent Rooms**, which is also 3XIA00's, and which also has no licence for its own work ("No separate license has been chosen yet", its `ATTRIBUTION.md`). So 3XIA00 holds the rights to the starting code too, and can license this copy as he likes.
- **The teaching method** is 3XIA00's own skill. It names Vibe Learning (Tasihi89, MIT) as its source, and that notice is kept in `src/agent/vibe-learn/LICENSE-vibe-learning.txt`. MIT material may be used under any of the licences below, as long as the notice stays.
- **The libraries** (React, Vite, `pg`, `ws` and the rest) are used through `npm` and not copied in. They keep their own licences and none of them limits the choice.
- **Much of the code was written by Claude, directed and reviewed by 3XIA00.** How far copyright covers text written by a model is not settled law. In the United States the Copyright Office registers only what a human authored. I state this from memory and have not looked it up today. What follows from it is in the pros and cons below.

**Assumptions**:

- 3XIA00 is the only person who has written to this repository. If that changes, every later change of licence needs the other authors' consent.
- I am not a lawyer. What I say about each licence is the well-known reading of its text, from memory, not checked against the texts today. Each licence is named exactly so that it can be checked.

**Confirm**: 3XIA00, in particular whether the course, the professor or the university has any say (QST-OTHERS-SAY). I cannot know that.

---

## Questions

### QST-LICENCE: Which kind of licence should AI-TA's own code and texts have?
- Status: answered
- Why asking: AI-TA's own work has no licence, so today nobody but you may legally change it or run a changed copy, and `DEPLOY.md` now invites people to deploy their own. The files from the template stay under Apache-2.0 whatever you pick. The full pros and cons of each kind are under "Decision → Options" below; each bullet here is the short form.
- Need: pick a letter (or override — any shape answers). If the English `vibe-learn` skill in `src/agent/vibe-learn/` should be left out of the licence, say so.

Options:
- **A — Apache-2.0**: Anyone may use, change, run and sell it, also in closed products, if they keep the notices and say what they changed. It is the licence already in this repository for the template's files, so the whole repository would be under one licence. Choose it if you want the widest use and the least to explain.
- **B — MIT**: The same freedom as A in a much shorter text; the only condition is to keep your notice. The repository would then carry two licences, MIT for your work and Apache-2.0 for the template's files. Choose it over A if a short licence that everyone knows matters more to you than having one licence for everything.
- **C — AGPL-3.0**: Anyone may use, change and run it, but whoever changes it and lets people use the changed version over a network must offer those people the changed source, under the same licence. It is the one licence here that reaches someone who only *hosts* a changed copy. Choose it if improved copies should stay open, and a company should not be able to build a closed service from your work.
- **D — GPL-3.0**: The same sharing condition as C, but only when someone *passes on* a copy. Running a changed server for others is not passing it on, so for a hosted service it asks almost nothing more than A while being as strict as C to read. Listed because it is the best-known licence of this kind; I see no reason to choose it over A or C here.
- **E — Non-commercial (PolyForm Noncommercial 1.0.0)**: Anyone may use and change it for non-commercial purposes; the text names schools and universities as allowed. No company may use it commercially without asking you. It is not an open-source licence, and "commercial" is not always clear. Choose it if keeping companies out matters more than being open source.
- **F — No licence for now**: All rights stay with you. People may read and fork on GitHub and nothing more. The guide would have to say that deploying a copy needs your permission. Choose it only to wait, for example for the answer to QST-OTHERS-SAY.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — Apache-2.0.** *Rationale*: The stated wish is that people deploy their own version, and A puts nothing in their way. The repository already ships Apache-2.0 `LICENSE` and `NOTICE` files for the template's part, which stay in any case; with A there is one licence for everything and the only change is a section in `NOTICE` for AI-TA. Every other pick leaves two licences in one repository and a sentence to explain which covers what. A is also the pick that loses least if parts of the code written by a model turn out not to be protected by copyright, because it asks for almost nothing that would need enforcing. *Confidence*: 0.6 — because the pick depends on something I do not know: whether you mind someone building a closed or paid service from this. I know the repository; I do not know that. *If wrong*: if you want changed copies that are offered to others to stay open, this flips to **C**. C costs the people this project is for very little: on GitHub's free plan a page can only be published from a public repository, so anyone who follows `DEPLOY.md` already shows their source. And if QST-OTHERS-SAY turns up a rule, that rule decides, and it is **F** until then.

**ANS:** (by ⟦HUMAN-NAME⟧)
A. Though I personally think this is just a small personal project that fits MIT a bit more, having the full repo with one licence is obviously more convenient for others.

---

### QST-OTHERS-SAY: Does anyone besides you have a say in how this work is licensed?
- Status: answered — given in the session's question dialog on 2026-12-11, written down here by Colloquy 5.2
- Why asking: A licence can only be given by whoever holds the rights. This is a course project, and the professor provided the model key it runs on. Some courses and universities have rules about who owns work made for a course or with their resources; many leave it with the student. I cannot know which holds here, and a licence given without the right to give it would have to be taken back.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Only me**: You know that the work is yours to license (for example, the course says so, or you have already asked). The licence can be added as soon as QST-LICENCE is answered.
- **B — I will ask first**: You ask the professor one question: "May I publish my course project under an open-source licence, and is there a rule about which?" Nothing is added to the repository until you have the answer.
- **C — There is a rule**: You already know of a rule or an agreement that limits the choice. Say what it is, and QST-LICENCE is answered within it.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**B — I will ask first.** *Rationale*: The question costs one message, and the professor is already going to read `FEEDBACK-REQUESTED.md`, so it can travel with that. The key the TA runs on is the professor's, provided for this project (`CLAUDE.md`, "Current focus"), which is the kind of fact such rules sometimes turn on. I have not read the course's or the university's rules, and I should not guess them. *Confidence*: 0.7 — because I know the cost of asking is small and I do not know the rules. *If wrong*: if you already know the work is yours to license, this is **A** and nothing waits.

**ANS:** (by 3XIA00, 2026-12-11)
A — "Only me: add it now". Chosen in the session's question dialog, after "Please add the licence and push the local commits to github". The dialog said that this is a course project running on the professor's model key, and that a licence, once pushed, cannot be taken back for that version.

---

### QST-HOLDER-NAME: How should the copyright line name you?
- Status: answered — given in the session's question dialog on 2026-12-11, written down here by Colloquy 5.2
- Why asking: Every licence in QST-LICENCE except F needs one line that names who holds the rights, for example "Copyright 2026 …". It goes in `NOTICE` or in the licence file, in a public repository. The repository already shows both of your names: "3XIA00" on every commit, and your real name in `CLAUDE.md`. So neither choice reveals anything new; the question is which name you want people to cite.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — 3XIA00**: The GitHub name only. It matches the commits and the design record. A made-up name in a copyright line is valid, but it identifies you less clearly if the line ever has to be relied on.
- **B — Your real name**: The usual form of a copyright line, and the name a university or an employer would recognise.
- **C — Both**: Your real name with "(3XIA00)" after it. It identifies you clearly and ties the line to the commits.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**C — Both.** *Rationale*: A copyright line exists to say who can give permission, and a real name does that best; the GitHub name connects it to the history, where every commit is signed "3XIA00". `CLAUDE.md` in this public repository already gives both. *Confidence*: 0.6 — because this is partly a matter of how you want to appear in public, which is yours to weigh, not mine. *If wrong*: if you prefer that your real name does not stand in more public files than it must, this is **A**.

**ANS:** (by 3XIA00, 2026-12-11)
C — "Real name + (3XIA00)". Chosen in the session's question dialog. The line in `NOTICE` reads "Copyright 2026 Yuzhou Shen (3XIA00)".

---

## Decision

### Context

The question is what other people may do with AI-TA, and what they owe in return. Four facts about this project shape the answer more than the licences' general reputations do:

1. **It is a service, not a program people install.** A copy is a server and a page. Most licences attach their conditions to *passing on* copies of the code. Someone who takes this code, changes it and runs it for their students passes nothing on, except the page's own script, which the browser downloads. Only one licence here (C) attaches a condition to *running* a changed copy for others.
2. **The people it is meant for already publish their source.** `DEPLOY.md` uses GitHub Pages, and on GitHub's free plan a page can be published only from a public repository (GitHub's documentation, from memory). So a professor who follows the guide has a public fork. A condition to share the source costs that person nothing new. It would bind someone who deploys another way from a private copy, which is what a company would do.
3. **Part of the repository is already licensed, and stays so.** The template's files are Apache-2.0. A choice other than Apache-2.0 means two licences in one repository.
4. **Much of the code was written by a model.** Where copyright does not reach, a licence's conditions cannot be enforced. A licence that asks for little (A, B) loses nothing by that. A licence whose value is its condition (C, D, E) could be weaker than it reads. Nobody can say today how much weaker.

All five real licences below also carry the sentence that the work comes "as is", without warranty. That matters for a project whose copies will hold students' messages and spend money on a model. With no licence (F), nothing says so.

### Options

**Option A**: Apache-2.0 (permissive)
- Pros:
  - Anyone may deploy, change and build on it, which is the stated wish.
  - One licence for the whole repository: the `LICENSE` file is already this text. Only `NOTICE` gets a section for AI-TA.
  - Universities and companies accept it without review; nobody has to ask a lawyer before trying AI-TA.
  - It has an express grant of patent rights, and it says that it gives no right to the project's name.
  - It can be made stricter or looser later for new versions (see "Changing it later").
- Cons:
  - A company may take the code, improve it, and run a closed, paid service. They owe you only the notice.
  - Changes other people make to their copies need never come back to this project.
  - It asks those who change files to say so, and to carry the `NOTICE` file along; a little more for a forker to get right than MIT.

**Option B**: MIT (permissive)
- Pros:
  - The same freedom as A.
  - About twenty lines that anyone can read in a minute. It is the licence of Vibe Learning, which the teaching method names as its source, and of most of the libraries.
  - The only condition is to keep the copyright line and the licence text.
- Cons:
  - The same as A's first two.
  - Two licences in the repository: MIT for AI-TA's work, Apache-2.0 for the template's files. `README.md` and `ATTRIBUTION.md` must say which covers what, and a new file must be put on the right side every time.
  - No express patent grant. For this project I see no practical weight in that.

**Option C**: AGPL-3.0 (sharing condition that reaches a hosted service)
- Pros:
  - Whoever changes AI-TA and lets other people use the changed version over a network must offer them its source under the same licence. Improvements made by a company that hosts it stay open.
  - It costs the intended users almost nothing, by fact 2 above: their fork is public already.
  - While you are the only author, you are not bound by it yourself, and you can still give anyone a different licence.
  - The template's Apache-2.0 files and the MIT notice can be used inside an AGPL-3.0 project.
- Cons:
  - Some companies forbid their staff to use AGPL code at all, and some university offices will want to review it. It makes some people stop before they try.
  - A copy must show its users where its source is. The page would need a "source" link that each copy can set, like the deletion address in `DEPLOY.md`. That is a small piece of work, and one more thing for a deployer to get right.
  - Two licences in the repository, as with B.
  - Its condition is what it is chosen for, and that condition rests on copyright, which fact 4 makes less certain here.
  - Someone who wants to take a part of AI-TA into a project under a permissive licence cannot, without asking you.

**Option D**: GPL-3.0 (sharing condition on passing on copies)
- Pros:
  - The best-known licence of its kind; the same compatibility with the template's files as C.
  - Whoever passes on a changed copy must pass on its source. For AI-TA that covers the page's script, which every browser downloads.
- Cons:
  - It does not reach someone who changes the server and only runs it. So for the main part of this project it protects no more than A.
  - It still has the cons of C: reviews, two licences, a long text.

**Option E**: Non-commercial, source available (PolyForm Noncommercial 1.0.0)
- Pros:
  - Says the most direct thing: free for teaching and learning, not for business. Its text names educational institutions as allowed users (from memory).
  - A company that wants to use it has to come to you.
- Cons:
  - It is not open source as the term is commonly defined, and the repository could not be described as open source. Some people and some funders care.
  - "Commercial" has unclear edges: a tutoring company, a paid summer school, a teacher paid per course.
  - It cannot be combined with code under C or D, and projects under those licences cannot take from it.
  - Its value is its condition, so fact 4 weighs on it most.
  - Creative Commons' non-commercial licences are the better-known ones of this kind, but Creative Commons itself advises against using its licences for software; that is why PolyForm is named here.

**Option F**: No licence for now
- Pros:
  - Nothing is given away before QST-OTHERS-SAY is answered. A licence, once given for a version, cannot be taken back from those who have it.
  - No work.
- Cons:
  - It contradicts `DEPLOY.md`: the guide would have to say "ask the author first", and each permission would be a private arrangement.
  - No "as is, without warranty" statement.
  - People and institutions that check licences will not touch it; that includes anyone who would otherwise send an improvement.

### Changing it later

- The author can always put **new** versions under a different licence, as long as he is the only author or the other authors agree.
- What was published under a licence **stays** available under it. So going from strict to open is always possible, and going from open to strict covers only what comes after: the version that was open stays open for anyone who has it.
- That makes F, then C, then A an order in which each step can still be taken later. It is one argument for starting with the stricter choice when in doubt. Against it stands that a strict start costs the first users, which is when a project most needs them.

### Chosen: Option A, Apache-2.0

**Rationale**: 3XIA00, 2026-12-11: "A. Though I personally think this is just a small personal project that fits MIT a bit more, having the full repo with one licence is obviously more convenient for others." So the choice was between the two permissive licences, and one licence for the whole repository decided it.

**Trade-offs accepted**: Anyone may build a closed or paid service from this and owes only the notices. Changes other people make need not come back. The licence text is long where MIT's is short.

**What was added** (2026-12-11):

- `NOTICE`: a section for AI-TA with the line "Copyright 2026 Yuzhou Shen (3XIA00)" (QST-HOLDER-NAME = C), before the template's notice, which is kept unchanged.
- `LICENSE`: not changed. It was already the Apache-2.0 text.
- `README.md` has a "Licence" section; `DEPLOY.md` says what a person who deploys a copy may do and must keep; `ATTRIBUTION.md` has a "Licensing" section and lists `NOTICE` among the template's files changed here; `package.json` names the licence (and its description, which still described the grading TA, is corrected).
- **The licence covers the English `vibe-learn` skill** in `src/agent/vibe-learn/`. QST-LICENCE asked 3XIA00 to say so if it should be left out, and the answer did not. I read that as "covered" and have told 3XIA00 so. The Chinese original is not in this repository and is not touched. Confirmed by 3XIA00 on 2026-12-11, who asked whether there is any concern: "I think we can cover the vibe-learn skill." What I answered:
  - No concern that should stop it. The skill is 3XIA00's own, so it is his to license. Its notes say it was written with Vibe Learning (MIT) as its inspiration and is not a copy of that app or its files (`src/agent/vibe-learn/README.md`); even where a text does build on MIT material, MIT allows passing it on under another licence as long as its notice is kept, and it is kept.
  - What it means: anyone may take the English skill text, change it and use it, also in a paid or closed product, if they keep the notices. That holds for good for the version that was pushed.
  - What it does not change: the licence is not exclusive. 3XIA00 still owns the skill and can publish it, or the Chinese original, anywhere else under any terms.
  - The method itself, as an idea, was never something a licence could keep back: copyright covers the wording, not the way of teaching.
  - The English wording was written by a model from 3XIA00's Chinese text, so how far copyright covers that wording is the same open point as for the code. For a licence that asks for almost nothing, it changes nothing.

**What I checked in the licence's text** (the `LICENSE` file, read today), because the first draft spoke from memory:

- The permission cannot be taken back: "perpetual, worldwide, non-exclusive, no-charge, royalty-free, irrevocable" (section 2).
- A person who passes the work on must give a copy of the licence, say in changed files that they changed them, keep the notices, and carry the `NOTICE` file's content (section 4, a to d).
- It grants patent rights expressly (section 3) and gives no right to the project's name (section 6).
- It comes "AS IS", without warranty, and limits liability (sections 7 and 8).
- A change that someone sends to this project is under the same licence unless they say otherwise (section 5). That settles the concern about contributions in the first draft's follow-ups.

Still from memory, and no longer deciding anything: what this record says about the other five kinds of licence, about GitHub's free plan, and about copyright in text written by a model.

### Consequences

What each answer to QST-LICENCE would have changed in the repository (A is the one that was done):

- **A**: a section for AI-TA in `NOTICE` with the copyright line; one sentence each in `README.md`, `ATTRIBUTION.md` and `DEPLOY.md`; `"license": "Apache-2.0"` in `package.json`.
- **B**: a new file `LICENSE-MIT` with the copyright line; `README.md` and `ATTRIBUTION.md` say which files are under which licence; `package.json`.
- **C** or **D**: a new file with the licence text; the same sentences as B; for C also a "source" address the page shows, set per copy the way `CONTACT_URL` is, and a line in `DEPLOY.md` about it.
- **E**: a new file with the licence text; the sentences as B; `README.md` no longer says or implies "open source".
- **F**: `DEPLOY.md` says that deploying a copy needs the author's permission, and how to ask.

In every case the template's `LICENSE` and `NOTICE` stay, and `CITATION.cff` and `.zenodo.json`, which came with the template and say Apache-2.0, need a look to see whether they describe the template or this project.

---

## Open Follow-ups

### QST-CITATION-FILES: What should happen to the two citation files that still describe the template?
- Status: answered
- Why asking: `CITATION.cff` and `.zenodo.json` came with the template and were never changed. They give the template's title ("ADRs for AI: Human-AI Collaboration Template A"), its author (Jérémie Lumbroso) and its DOI. GitHub reads `CITATION.cff` to show a "Cite this repository" button, so on AI-TA's page that button cites the template under its author's name, as if it were this project. I found this while adding the licence and did not change the files: they are the template's, and whether AI-TA should be citable at all is yours to say. It does not affect the licence.
- Need: pick a letter (or override — any shape answers)

Options:
- **A — Remove both**: The "Cite this repository" button disappears. The template stays credited where it already is, in `NOTICE`, `ATTRIBUTION.md` and the README. Nothing new has to be written or kept current.
- **B — Rewrite for AI-TA**: `CITATION.cff` gets AI-TA's title, you as author, and a line that credits the template; `.zenodo.json` is removed, because AI-TA has no archive at Zenodo. Choose it if you want people to be able to cite AI-TA, for example in a course report.
- **C — Leave them**: Nothing changes. The button keeps citing the template from AI-TA's page.

**Recommendation**: (by Colloquy 5.2, claude-fable-5-2, 2026-12-11)

**A — Remove both.** *Rationale*: As they stand, the files say something untrue about this repository: its title, its author and its DOI are another work's (`CITATION.cff`, lines 17 to 49). Removing them corrects that with no new text to maintain, and the credit to the template is already given in three places. *Confidence*: 0.7 — because I read both files and the wrong statement is plain; I do not know whether you want AI-TA to be citable. *If wrong*: if you want a citation for AI-TA, this is **B**.

**ANS:** (by ⟦HUMAN-NAME⟧)
A

---

- [x] Unverified: what I say about each licence is from memory. Before the licence file is added, I read the chosen licence's text and check the sentences this record relies on. (2026-12-11: done for Apache-2.0; see "What I checked in the licence's text". The rest stays from memory.)
- [ ] Future task: Agent Rooms has the same open item. The answer here can be used there; it is a separate repository and a separate decision.
- [x] Concern: if other people start sending changes, the repository should say under which licence contributions are taken. (2026-12-11: Apache-2.0's section 5 says it: the same licence, unless the sender says otherwise.)

---

## Action Items

- [x] Answer QST-OTHERS-SAY, QST-LICENCE and QST-HOLDER-NAME - Owner: 3XIA00 (2026-12-11: A, A, C)
- [x] After the answers: add the licence as listed under "Consequences", and take the "not chosen yet" sentence out of `DEPLOY.md`, `README.md` and `TODO.md` - Owner: Colloquy 5.2 (2026-12-11)
- [x] Answer QST-CITATION-FILES - Owner: 3XIA00 (2026-12-11: A, remove both)
- [x] Remove `CITATION.cff` and `.zenodo.json`, and say so in `ATTRIBUTION.md` - Owner: Colloquy 5.2 (2026-12-11)

---

## Validation

- [x] Colloquy 5.2: the facts about this repository are checked against its files today (`LICENSE`, `NOTICE`, `ATTRIBUTION.md`, `src/agent/vibe-learn/LICENSE-vibe-learning.txt`, Agent Rooms' `ATTRIBUTION.md`)
- [x] Colloquy 5.2: the chosen licence's text was read before it was applied (2026-12-11; the other five were not re-read)
- [x] 3XIA00: chose among the options as laid out (2026-12-11)
- [x] Colloquy 5.2: the gate is green with the licence added (2026-12-11)
- [x] Colloquy 5.2: pushed on 2026-12-11; GitHub reads the repository's licence as Apache-2.0 (asked through its public API after the push)

**Notes**: This record gives no legal advice. For a course project the risk of a wrong choice is small and every choice but giving a licence can be undone; giving one cannot be undone for the version it was given for.

---

## Iterations

### Iteration 1 (2026-12-11)
- Trigger: 3XIA00 asked for a record of the pros and cons of each kind of licence for this project, while the deployment guide was being written.
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: first draft; three questions open.
- Outcome: `Draft`

### Iteration 2 (2026-12-11)
- Trigger: 3XIA00 answered QST-LICENCE in this file and said: "answered. Please add the licence and push the local commits to github". The other two questions were still open, and the copyright line could not be written without one of them, so I asked both in the session's question dialog before adding anything; 3XIA00 answered there.
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: Apache-2.0 for AI-TA's own work, with the copyright line in `NOTICE`. QST-OTHERS-SAY = A, against my recommendation of B: 3XIA00 says the work is his alone to license. The licence's text was read and the record's claims about it checked. One new question, QST-CITATION-FILES, found on the way.
- Outcome: `Draft → Implemented`

### Iteration 3 (2026-12-11)
- Trigger: 3XIA00 answered QST-CITATION-FILES in this file: A, remove both.
- Contributors: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
- Changes: `CITATION.cff` and `.zenodo.json` are removed. Before removing them I looked for what the template says about them: its `kintsugi.yaml` calls them "the TEMPLATE's own citability" and says that in a project made from it they are "a false citation surface", so the removal is also what the template intends. `ATTRIBUTION.md` says that they were removed and why. The licence was pushed before this iteration; the removal is a later commit.
- Outcome: `Implemented` (unchanged)

---

## Glossary

- **Permissive licence**: allows almost everything, including use in closed products, and asks only that notices are kept (A, B).
- **Sharing condition (copyleft)**: whoever passes on, or with C also hosts, a changed version must offer its source under the same licence (C, D).
- **Source available**: the source can be read and used under conditions that the common definition of open source does not allow, such as "not for business" (E).
- **Passing on (distribution, "conveying")**: giving someone a copy of the code. Letting someone use a server is not passing on its code.

---

## Links

- Related ADRs: [ADR-0003](0003-stack-and-hosting-github-pages-render-neon-and-neon-auth-on-free-plans.md) (where it is hosted), [ADR-0010](0010-build-plan-for-the-learning-ta-phase-1.md) (the plan; step L5 is deployment)
- Related files: [`DEPLOY.md`](../../DEPLOY.md), [`ATTRIBUTION.md`](../../ATTRIBUTION.md), `LICENSE`, `NOTICE`
