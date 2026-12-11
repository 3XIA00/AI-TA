# The First Gate Run: two bugs that only an empty database could show

**Date**: 2026-12-11
**Authors**: 3XIA00, Colloquy 5.2 (claude-fable-5-2)
**Topic**: Holding a commit until the gate had really run found two bugs that reading the code had not.

## The Discovery

Milestone 1 was a subtraction: take the Agent Rooms code and remove what AI-TA does not need. When the edits were finished, the typecheck passed, the page built, and three tests passed. The other 25 tests needed a database, and the database address was not in `.env` yet.

The tempting reading was "this is done". The code had been running in Agent Rooms for weeks, the changes were deletions and renames, and the compiler agreed. The Fifth Directive says the gate must be green before a commit, so the code was held back, and ADR-0007 said in a table what had and had not been checked: "Tests that need a database: **not run**".

When `DEV_BRANCH` arrived, `just gate` was run for the first time for real. It failed twice, and neither failure was in the code that had been edited.

**First failure: the gate itself.**

```
.claude/agent.env: line 7: ASDF_DIR: unbound variable
error: Recipe `gate` failed with exit code 1
```

The gate recipe had been written earlier the same day, by copying a line from another project. Its three parts had each been run by hand, separately, and each had behaved as expected. The recipe that joins them had never been run. It was committed with a message saying the gate was wired. It was wired to a wall.

**Second failure: the migration.**

```
error: duplicate key value violates unique constraint "pg_type_typname_nsp_index"
 ❯ migrate src/server/db.ts:39:3
```

Three test files start at once, and each one creates the tables "if they do not exist". On a database with no tables, two of them can both see "no table" and both try to create it. The bug came with the copied code. The likely reason it had not shown itself before is that a database which already has its tables cannot trigger it, and a long-lived development database always has them. A brand-new Neon branch was an empty database, which is the one condition the bug needs.

## Why This Matters

Both bugs would have reached other people. The migration race would have failed the first automated check on GitHub, on the first day of a new course's database, or for the first student who cloned the repository to learn from it, and it would have failed only once and then passed, which is the kind of failure people learn to ignore. The gate bug would have meant that the command every commit is supposed to pass could not pass on this machine at all.

## Fifth Directive at Work

"Never serve changes with a failing gate" did its job in an unglamorous way: it turned "I have not been able to check" into "so it is not committed". The directive does not ask whether the unchecked code is probably fine. Here it was probably fine, and the edited code was in fact fine. The failures were next to it.

The Third Directive then shaped the fix. The regression test had a problem: the real tables now exist, so the race cannot happen again on this database. The test creates a scratch schema that starts empty and runs five migrations into it at once. Before the fix it produced the same error message, word for word; after it, three clean runs.

## Lessons Learned

- **A check that has never run is not a check.** The gate recipe was committed before it had executed its own last lines. "Wired" should mean "ran".
- **Inherited code is tested only on inherited conditions.** Copying working code into a new project changes its starting state (an empty database, a different shell set-up) even when no line changes.
- **Say what was not verified, in the record, at the time.** The "not run" row in ADR-0007 is why the hold was visible to 3XIA00 rather than a private worry of the seat that made it.
- **"Fails once, then passes" is worth a test.** The race fixed itself on the second run. Without the regression test there would be nothing left to show it had ever existed.

## Metacognitive Insight

Confidence came from the wrong place. The edits felt safe because they were deletions, and that was true. But the question the gate answers is not "were the edits safe?"; it is "does this work here?". Those came apart exactly where nobody had been looking: the new project's first minute.
