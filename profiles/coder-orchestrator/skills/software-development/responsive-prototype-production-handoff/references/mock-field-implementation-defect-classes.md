# Delegating mock-derived field work to an external coding CLI

Companion to `configurable-todo-edit-and-logging-integrity.md`, which holds the rubric.
This file is the launch/monitor shape that worked when a mobile mock supplied a dozen new
form and logging fields (Goal Guide: recurrence days, repetitions/unlimited, auto-log time,
editable criteria/levels/points, multi-select analytics aggregations).

## Launch

Attach the mock image and pass the brief on **stdin** — argv quoting loss is the common
failure on long multi-clause prompts:

```bash
python3 - <<'PY' | codex exec --dangerously-bypass-approvals-and-sandbox -i /path/mock.png -
print('''Implement <feature> in <repo>.
User request: <1,2>
Mock details to implement where compatible with the existing domain: <fields>.
Do not invent disconnected fake controls: inspect the existing schema/API and extend it
minimally end-to-end.
Constraints: existing deps/components/theme tokens only; accessible and responsive;
preserve unrelated behavior; focused tests; run tests + build.
No commit, push, or deploy. Protect unrelated dirty/untracked files.''')\nPY\n```\n\nWhen the user has already authorized a commit, replace that last line with\n`Commit to the current branch when green, but do not push or deploy` and restate the\noperator's ask in the follow-up fix prompts (\"the user asked to commit once done\") — the\nagent will otherwise keep handing back an uncommitted tree. Do not re-open scope between\nrounds, and stop reviewing once a verdict is `patch is correct` with only non-blocking notes.
PY
```

Run with `background=true, pty=true, notify_on_complete=true`, then end the turn. Verify
`--dangerously-bypass-approvals-and-sandbox` and `-i` exist in `codex exec --help` first;
`-i` attaches images to the initial prompt.

## Three parallel gates after the implementer exits

1. `git diff --check && npm test && npm run build && npm run typecheck` in one background
   process — fresh evidence that lands even while review output streams.
2. `codex exec review --uncommitted --dangerously-bypass-approvals-and-sandbox`.
3. One `delegate_task(role="leaf")` reviewer with "do not modify files", ranked findings
   with file/line, ending exactly `APPROVED` or `CHANGES REQUIRED`.

The two reviewers find different classes; run both on anything larger than a bug fix.
Do not announce a commit/deploy boundary until both verdicts are in.

## Fix rounds

Batch every confirmed finding into **one** follow-up prompt ("fix ONLY these findings",
numbered). Expect roughly one new finding class per round — the Goal Guide job took six —
so do not interpret a second wave as a failed delegation. Preserve earlier fixes
explicitly by name in each new prompt, and re-run the full suite each time: evidence from
before a fix is stale even when the fix looks trivial.

## Defect classes that only appeared in later rounds

Rounds 1–2 catch wiring, IDs, and atomicity. Rounds 3+ catch the semantics of the new
scheduler/logging math. Probe these explicitly instead of waiting for a reviewer:

| Probe | Defect it exposes |
|---|---|
| Create a todo *today*, run catch-up | Retroactive backfill before `createdAt` — phantom history for days the habit did not exist |
| Past date with 3/5 manual reps, run catch-up | Catch-up "tops up" a settled day, converting a failed day into a completed one |
| Unlimited target with existing manual reps | Auto-log adds 1 anyway and inflates totals; unlimited must log only when there is no progress at all |
| Two scheduler ticks | Second tick must be a no-op for reps **and** criterion notes |
| Delete an auto log, then reload | GET-triggered `runAutoLogs` re-creates it; auto rows are system-owned, so remove their Undo rather than pretending it works |
| Double-click "Log defaults now" | Not idempotent: posts a full target twice; needs an in-flight ref + remaining-shortfall math that counts `auto` logs too |
| Tap criterion level twice | Appends a second ordinal log for the same criterion/day, so analytics double-counts one criterion; replace (delete-then-post) instead |
| Two todos averaging 4 and 6 | Summary cards sum non-additive metrics: additive is only `sum`; average needs Σsum/Σcount, highest/lowest need max/min |
| Clear the auto-log time input | `'' < '22:00'` compares false, so defaults fire immediately; use `\|\|` not `??`, or reject blank |
| Create *and* edit dialogs | A palette/preset row added to one dialog is silently missing from the other; extract one shared component |
| 390px card with a counter | `flex-wrap justify-between` wraps the counter onto its own line on long titles only |
| 3-item level grid at 390px | `repeat(auto-fit, minmax())` leaves an empty cell; use explicit 2 columns and span the odd item |

Migration note: older ordinal logs carry empty `note`s, so a new `criterion:<id>` matching
rule makes all pre-existing ordinal history stop counting. Decide explicitly whether to
migrate notes or accept the reset, and say which in the changelog.

## Verify the scheduler without touching the page

The scheduler is the easiest thing to fake-verify. Prove it end-to-end: create the todo via
API with `autoLogTime: '00:00'`, read `/api/analytics` (**before** any `/today` request —
that is the whole point), sleep one tick interval, read again and assert exactly one rep +
one criterion log, then read after a second tick and assert the numbers are identical.


- A "persistence" test that only round-trips an object through store getters proves
  serialization, not the endpoint.
- Wall-clock sleeps instead of an injected `Date`.
- CSS/string assertions instead of accessibility-tree roles (`role="alert"`,
  `columnheader` names) for things that must be *absent*.
