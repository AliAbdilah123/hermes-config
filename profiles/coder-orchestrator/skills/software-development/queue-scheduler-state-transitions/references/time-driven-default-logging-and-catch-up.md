# Time-driven default logging and bounded catch-up

Use when a product promises that a default log or state transition happens at a configured local
time, even if nobody has the relevant page open.

## Contract

A read endpoint is not a scheduler. Triggering automatic work only from `GET /today` makes the
feature activity-driven, misses dates when nobody visits, and usually cannot recover yesterday
after restart.

Implement one deterministic domain seam that accepts an explicit instant/date and is shared by:

- a background timer or scheduler independent of page traffic;
- startup/restart catch-up over a bounded recent window;
- an optional read-path safety invocation, if retained.

Keep the catch-up window deliberately bounded. Add a `ponytail:` comment naming the ceiling and
upgrade path (for example a durable scheduler cursor/checkpoint) rather than silently scanning
unbounded history.

## Correctness rules

- Convert the supplied instant through the user's configured timezone before comparing local
  cutoff time and recurrence day.
- Scope candidates and writes to the owning user/account, and enumerate owners from the project
  table — not from whichever rows happen to have logs.
- Preserve per-date and per-log-kind idempotency so timer, catch-up, and read-path races cannot
  duplicate work.
- **Count every non-generated source of progress, not just `manual`.** `ai_confirmed` (or any
  future confirmed source) is real user progress; summing only `manual` lets the scheduler
  re-log work the user already did and overshoot the target. Exclude only your own generated
  source (`auto`).
- For finite repetition targets, sum existing non-auto repetition progress and insert only the
  positive shortfall. If the target is met/exceeded, insert nothing.
- **Unlimited targets:** product semantics are almost always "at least one rep today counts as
  progress". Do not unconditionally write `1`. Write one generated rep only when there is no
  non-auto rep progress for that date; otherwise write nothing.
- **Never backfill dates before the entity existed.** Catch-up over N recent local dates will
  happily generate rows for a todo created 20 minutes ago, polluting analytics and marking
  pre-existence days complete. Compare each candidate date against the node's own creation local
  date (`createdAt` → local date) and skip earlier dates. Test: brand-new daily auto-log todo
  gets zero catch-up rows; a todo created 3 days ago gets catch-up only on/after that date.
- **Skip completed entities** for scheduled/backfill runs (for example `status === 'done'`).
  `getTree(false, ...)` excludes only archived rows, so "not archived" is not "active".
- For criterion defaults, give each generated value stable per-note identity; reruns must not
  duplicate one criterion while suppressing another.
- Timer handles should be `unref()`'d (or equivalent) and cleanly stoppable so tests and shutdown
  do not hang.

## Blank or malformed configured values

An empty time string is not a value. `rule.autoLogTime ?? '22:00'` keeps `''`, and
`localTime < ''` is always false — so clearing the field silently makes defaults fire
*immediately* instead of at the default hour. Normalize with `||` (or validate before persist)
in every consumer: the domain seam, the badge/label copy, and the form. Same shape of bug applies
to any nullable scalar that doubles as "use the default".

## Generated rows are system-owned

Once defaults are written at the cutoff, an "Undo" affordance on generated rows is a lie: the
delete succeeds, then the read-path seam (and the timer within a minute) recreates the row.
Either hide/disable undo for `source === 'auto'` rows and keep them visibly labeled as automatic,
or add a real dismissal/tombstone the generator respects. Do not leave a button that appears to
work and silently reverts.

## Deterministic verification

Leave focused tests around the extracted seam rather than sleeping on wall-clock timers:

1. Before cutoff: no write.
2. After cutoff on an eligible recurrence day: expected default writes.
3. Non-due day: no write.
4. Partial repetition target: only remaining balance is written.
5. Completed/exceeded target: no repetition write.
6. `ai_confirmed` partial / completed progress: counts as progress.
7. Unlimited with existing manual and with existing `ai_confirmed` progress: no generated rep.
8. Rerun same date: no duplicates.
9. Missed prior eligible date within catch-up bound: recovered without any read-page request.
10. Entity created today: no retroactive rows for prior dates.
11. Entity already completed: no scheduled rows.
12. Restart/timer and optional read-path overlap: still idempotent.
13. Date outside catch-up bound: intentionally skipped.

Inject time (and ideally candidate dates) into the domain seam. Keep timer wiring thin enough that
tests call one tick directly; do not make the suite wait for real minutes or depend on host
timezone.

## Release review pitfall

A green persistence test is insufficient for time-driven behavior. Review the trigger path
separately from the generation logic: code can calculate perfect defaults yet never execute unless
a user opens a page. Conversely, a real timer can still inflate totals if it writes the full
repetition target instead of the unfinished balance, counts only one progress source, or backfills
dates before the habit existed.

Expect **one new invariant class per review round** on this feature type. Round-by-round this
pattern produced: missing scheduler → wrong repetition balance → ignored `ai_confirmed` → done rows
included → unlimited over-logging → undo re-create → blank time → pre-creation backfill. Each was
only found by asserting an *invariant* ("no write before the entity existed", "all non-auto
progress counts", "generated rows cannot be undone into duplication") rather than re-reading the
code that had just been fixed. Put the invariant list in the review brief; it converges much faster
than asking "review the diff" again.
