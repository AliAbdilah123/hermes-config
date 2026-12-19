# Catch-Up Schedulers Must Not Invent History

Applies to any periodic job that "catches up" missed dates/runs on next tick or restart:
auto-log habits, streak credits, daily digests, billing accruals, reminder fan-out.

## The two defects that look like features

**1. Backfill before the entity existed.** A catch-up loop that sweeps the last N dates
(`for daysAgo = N-1 ... 0`) will synthesize rows for dates on which the todo, subscription,
or user did not yet exist. A habit created this morning arrives with six prior days of
"auto-logged" completions — fabricated data that then inflates totals and averages.

Fix: bound each iteration by the entity's own start.

```ts
if (date < localDateInTimezone(new Date(node.createdAt), timezone)) continue;
```

Also skip when the date precedes the rule's own creation, and never backfill `one_off`
rules outside their `date`. Probe both directions: entity born today at 09:00 → 0 rows;
at 23:00 (past the configured time) → exactly 1 row.

**2. Idempotency key too coarse.** With a unique index on `(user, node, date, source)`
where `source='auto'`, a node can only ever hold ONE auto row per day. That breaks the
moment one job writes several distinct auto rows for the same node/day — a reps row plus one
row per scoring criterion. The first insert succeeds and every later one is silently
swallowed by the catch-all `catch {}`.

Fix: include a discriminative sub-key in the uniqueness tuple and in the row itself.

```sql
CREATE UNIQUE INDEX one_auto_log_per_user
  ON logs(user_id, node_id, local_date, source, note) WHERE source = 'auto';
```

with `note` values like `auto:reps` and `criterion:<criterionId>`. Preserve the key on
replay so retries are no-ops, and read existing keys back (`new Set(logs.map(l => l.note))`)
before inserting rather than relying only on the constraint.

## Interaction with manual progress

Auto-fill should top up what the user has not already done, not add a full target:

```ts
const manual = logs.filter(l => l.source !== 'auto' && l.criterionKind === 'reps');
const remaining = rule.repetitions === 'unlimited'
  ? (manual.length ? 0 : 1)
  : Math.max(0, (rule.repetitions ?? 1) - manual.reduce((t, l) => t + l.value, 0));
```

Count `manual` **and** `ai_confirmed` as human progress (`source !== 'auto'`) — otherwise
AI-confirmed work gets double-counted by a synthetic row.

## Restart and multi-tenant safety

- Run the sweeper once at startup, then on an interval; `timer.unref()` so tests and CLIs
  can exit.
- Iterate tenants from a persisted list (`listProjectUserIds()`), and wrap each tenant in
  its own `try/catch` — one bad timezone or corrupt row must not stop the other tenants.
- Cap catch-up (7 days here) and leave a `ponytail:` comment naming the cap and the upgrade
  path (a persisted per-tenant watermark) rather than silently sweeping unbounded history.
- Timezone: derive `today` and `localTime` per tenant via `Intl.DateTimeFormat` — never the
  server's zone. Compare local `"HH:MM"` strings for the run-time gate; that keeps the
  default (`autoLogTime || '22:00'`) working when the field is blank.

## Verification checklist

- [ ] Entity created today → no rows dated before creation.
- [ ] Feature enabled today on an old entity → no rows for past dates either.
- [ ] Run twice in a row → row count unchanged (idempotent).
- [ ] Node with 2 criteria → 1 reps row + 2 criterion rows, all persisted.
- [ ] Partial manual progress → auto row equals the shortfall, never the full target.
- [ ] Completed/archived entity → skipped.
- [ ] Restart catch-up for a missed eligible prior date → exactly one row.
- [ ] Non-due prior dates → untouched.
