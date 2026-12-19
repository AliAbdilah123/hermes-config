# Configurable todo edit and logging integrity

Use this checklist when a responsive task/todo editor adds nested scoring criteria, recurrence, automatic logging, or selectable analytics aggregations — typically because a mobile mock supplied those fields. This is a **schema and identity** change, not a styling task. In one case (Goal Guide, non-Maya "Add Child Node"/"Today's Todos" mock) it took **eight** review→fix rounds; every round found a real persisted-data bug that a green suite (36→49 tests) did not catch. Use this as a pre-delegation rubric, not a discovery exercise.

## Stable nested identities

- Preserve server-issued IDs for editable criteria and levels in form drafts and update payloads (`Omit<Criterion,'id'> & Partial<Pick<Criterion,'id'>>` shape).
- A title-only edit must not delete/recreate nested records.
- If logs reference nested IDs (including encoded references such as `criterion:<id>`), test that an edit leaves those references resolvable and completion/history unchanged. Anything encoded in a note makes ID stability a hard requirement.

## Multi-write edits

- Sequential `PATCH node` → `PUT rule` → `PUT criteria` is a partial-save bug, not a style choice. Collapse into one server endpoint plus a store transaction; add a store test that a mid-way failure rolls back.
- On failure the dialog must stay open with an accessible (`role="alert"`) retryable error; never close or claim success on partial failure.

## Async edit hydration

- Reset draft state when the selected record changes.
- Associate each load with the selected record ID or an abort signal; discard late responses for previously selected records.
- Disable submission until every configuration request for the current record succeeds.
- On load failure, show an error/retry state; never leave defaults saveable over persisted configuration. An unhandled rejection plus a live default form is the worst combination (early submit overwrites real recurrence and empties criteria).
- Test immediate submission, rapid record switching, stale response arrival, and request failure.

## Theme-default color semantics

- Use one canonical representation for “inherit theme”: `null` at persistence boundaries.
- A palette entry persisted as `''` silently defeats `?? 'var(--card)'` (empty string is not nullish) while the schema expects nullable — normalize blanks to `null` on save and cover "clear an existing color".
- Verify default fill, border, and text colors in every supported theme rather than checking swatches alone.

## Aggregation contract

- A selected aggregation is a domain contract, not a table-display preference.
- Apply enabled aggregations consistently to summary cards, charts, tables, exports, and API calculations. `flatMap` + `find` silently collapses a multi-value config to one chart row — emit one entry per configured value with a key containing entity ID *and* the value.
- Do not graph or headline a metric the user disabled.
- Tests should disable each common aggregation and assert it disappears from every analytics surface, asserting accessibility roles (`columnheader` names) rather than CSS.

## Derived defaults

- Editing the numeric points of the currently-selected default level must update the stored `defaultValue`, or the form shows no default and auto-log persists a score matching no configured level.
- The same applies to *effective* defaults computed on the read side. If analytics falls back to `['sum','average']` when a legacy rule has no stored `analyticsAggregations`, the editor must show that effective set and re-persist it. Initializing the editor from `?? []` shows nothing selected, and toggling one chip then persists only that chip — silently dropping the defaults the analytics page was displaying.

## Automatic logging verification

Exercise the real endpoint or scheduler boundary, not only JSON persistence:

- before/after configured local time;
- timezone and date-boundary behavior;
- recurrence/due-day filtering, and exclusion of already-`done` (and archived) todos — an "active" query that only drops archived nodes keeps logging completed todos across the whole catch-up window;
- one automatic log per logical criterion (idempotency);
- configured default level and points;
- repetition shortfall: sum **all** non-generated progress sources (`manual` *and* `ai_confirmed`); filtering to one source re-logs completed work. Exclude only the generated marker so reruns stay idempotent;
- **unlimited targets**: never hard-code a generated `1`. If any non-auto rep progress exists for that date, write nothing;
- **catch-up lower bound**: never generate rows for local dates before the entity existed. Check each candidate date against the node's creation local date. Without it a todo created minutes ago immediately receives `auto:reps` and criterion rows for the previous 6 days, polluting analytics and marking pre-existence days complete — and the 60-second scheduler makes it happen almost instantly;
- behavior after editing criteria while preserving IDs.

A persistence round-trip test cannot prove these side effects or uniqueness rules. Inject a fixed `Date` into a deterministic `runDueAutoLogs(store, now)` seam; never sleep on the wall clock.

## Generated rows are system-owned

If the UI offers Undo on an `source: 'auto'` row, deleting it triggers a reload that calls the same seam (and the timer within a minute) and the row reappears. Either hide/disable Undo for generated rows and keep them labeled `Auto-log`, or add a real dismissal the generator respects. A button that silently reverts is worse than no button.

## Blank configured values

`rule.autoLogTime ?? '22:00'` keeps `''`, and `localTime < ''` is always false — so clearing the time input makes defaults fire *immediately* instead of at the default hour. Normalize with `||` (or reject empty on save) in every consumer: the domain seam, the badge copy, and the form.

## Replace = write first, delete second

Logging a *new* value for the same criterion/date must not delete the previous row before the
replacement is persisted:

```tsx
// wrong: a failed POST leaves today's prior score permanently gone
for (const e of prior) await api.delete(`/api/logs/${e.id}`);
await api.post(...);
```

Post first, then drop the superseded rows. Tests assert the ordering directly —
`expect(deleteSpy).not.toHaveBeenCalled()` after a rejected POST — plus the prior value still
present. One review round called this the "data-loss window"; it is right.

## Silent failures are a defect, and the test runner tells on them

A failed-write regression test can assert "the old row survived" and **still fail**, because
`api.post` rejecting inside a click handler with no `catch` produces
`Vitest caught 1 unhandled error: Error: offline`. Treat an unhandled-rejection report from a
passing suite as a finding, not noise. Fix: wrap the write, `setLogError(...)`, render a
`role="alert"`, and never proceed to the destructive step. Apply the same wrap to multi-step
"apply all defaults" buttons so a mid-sequence rejection cannot half-apply silently.

Prove the failure path on the deployed app by aborting that one request in a real browser
(`ctx.route('**/api/todos/*/logs', r => r.abort())`), then read the alert text and the persisted
value through the public API. See `coding-agent-delegation-readiness` →
`references/failure-path-verification.md` for the runnable pattern, the module/browser-reuse trick,
and the Playwright locator pitfalls that cost time.

## Review strategy for this class

Expect one new *invariant class* per review round, not convergence. This feature produced, in order: activity-driven trigger → wrong repetition balance → ignored `ai_confirmed` → `done` todos still logged → unlimited over-logging → Undo regenerating rows → blank time = immediate → catch-up backfilling pre-creation dates → delete-before-write data loss → silent failure with no user-visible error. Each was found only by asserting an invariant ("no write before the entity existed", "all non-auto progress counts", "a failed write must not have destroyed prior state", "a generated row cannot be undone into duplication"), never by re-reading the code that had just been fixed. Hand the reviewer the invariant list instead of "review the diff" — it converges far faster than another full pass.

Two of those late rounds are only reachable by *failure-path* assertions, and both were caught by the test suite's own unhandled-error reporting rather than by the GREEN count: destructive-step ordering, and rejected writes that never surface to the user. Budget for them explicitly instead of stopping at the first all-green run.


## Trigger independence

An auto-log invoked only inside `GET /api/today` is not time-driven: nothing is written unless a user refreshes, and the next day cannot recover the missed date. Needs a timer (`unref()`'d so it cannot block shutdown or tests) plus bounded catch-up over a documented local-date window, with a `ponytail:` comment naming the ceiling and the upgrade path. Start the scheduler only outside test mode; keep the GET route calling the same seam so there is one implementation.
