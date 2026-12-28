# Capability-gated CRUD with an immutable ledger

Reference implementation shape for reservations/bookings/waits: mutable operational record, append-only history, one capability gating the surface.

## Schema (SQLite, Node `node:sqlite`)

```sql
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES tenants(id),
  table_id TEXT NOT NULL, table_name TEXT NOT NULL,
  reserved_for TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL CHECK(status IN ('Upcoming','Seated','Completed','Cancelled')),
  created_by TEXT NOT NULL, created_by_name TEXT NOT NULL, created_at TEXT NOT NULL,
  updated_by TEXT NOT NULL, updated_by_name TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS reservations_business ON reservations(business_id, reserved_for);

CREATE TABLE IF NOT EXISTS reservation_ledger (
  id TEXT PRIMARY KEY,
  reservation_id TEXT NOT NULL,          -- NOT a FK: the reservation gets deleted
  business_id TEXT NOT NULL REFERENCES tenants(id),
  actor_id TEXT NOT NULL, actor_name TEXT NOT NULL,
  actor_username TEXT NOT NULL, actor_role TEXT NOT NULL,
  action TEXT NOT NULL CHECK(action IN ('create','edit','status','delete')),
  created_at TEXT NOT NULL,
  before_json TEXT, after_json TEXT
);
CREATE INDEX IF NOT EXISTS reservation_ledger_business ON reservation_ledger(business_id, created_at);

CREATE TRIGGER IF NOT EXISTS reservation_ledger_immutable_update
BEFORE UPDATE ON reservation_ledger BEGIN SELECT RAISE(ABORT,'Reservation ledger is immutable.'); END;
CREATE TRIGGER IF NOT EXISTS reservation_ledger_immutable_delete
BEFORE DELETE ON reservation_ledger BEGIN SELECT RAISE(ABORT,'Reservation ledger is immutable.'); END;
```

`reservation_id` deliberately has **no** foreign key — `ON DELETE CASCADE` would erase exactly the history the feature exists to keep.

## Routes

| Method | Path | Notes |
|---|---|---|
| GET | `/api/<entity>?business=` | list, ordered by status rank then time |
| POST | `/api/<entity>?business=` | create, always `Upcoming` |
| PUT | `/api/<entity>/:id?business=` | edit fields (not status) |
| DELETE | `/api/<entity>/:id?business=` | delete record + `delete` ledger row |
| POST | `/api/<entity>/:id/status?business=` | transition, 409 on illegal |
| GET | `/api/<entity>/history?business=` | ledger, newest first |

Every route: capability check → business scope (`canAccess`) → CSRF on mutation. Record lookups use `.get(id, business)` so cross-tenant IDs are 404, never 403 (403 leaks existence).

Write mutations inside `BEGIN IMMEDIATE` / `COMMIT`, with `ROLLBACK` in a catch — the record update and its ledger row must land together.

## Transition map

```js
const allowed={Upcoming:['Seated','Cancelled'],Seated:['Completed','Cancelled'],Completed:[],Cancelled:[]}[row.status];
if(!allowed.includes(nextStatus)) return json(res,409,{error:'Reservation status transition is not allowed.'});
```

409 for illegal transitions. `Completed` and `Cancelled` are terminal — an edit is still allowed, a status change is not.

## Capability wiring

Add one capability (`manageReservations`) to the role→capability map, the `Capability` TS union, every `SYSTEM_PROFILES` entry that should hold it, and the `EDITABLE_CAPABILITIES` set. Front-end gating:

```ts
const allowed = capabilities ? capabilities.includes('manageReservations') : can(role, 'manageReservations');
```

Never `['cashier','manager','admin','superadmin'].includes(role)` — that is the bug that excludes custom profiles.

## Input validation

Trim and bound every field; treat phone as optional-but-format-checked (`''` or `^[+\d][\d\s().-]{2,39}$`); reject unknown bodies; validate the reservation time as a real date inside a sane year range; resolve `tableId` against the tenant's *live, enabled, non-archived* tables and snapshot `table_name` at write time.

## Acceptance checks

1. Unauthenticated → 401; kitchen/display → 403; foreign business → 403.
2. POST without CSRF → 403. POST with spoofed `createdBy` → 201, actor is the session user.
3. Invalid date / unknown table / blank name / bad phone → 400 each.
4. Create → history has exactly one `create` event, `before:null`.
5. `Upcoming→Completed` → 409. `Upcoming→Seated→Completed` → 200, 200. `Seated→Upcoming` → 409. `Completed→Cancelled` → 409.
6. Edit by a second user → `updatedByName` is the second user; `edit` event carries before/after diff.
7. Cross-tenant PUT → 404.
8. DELETE → list empty, history newest event is `delete` with `before.id` and `after:null`.
9. Direct `UPDATE reservation_ledger` → throws `/immutable/i`; row count unchanged.
10. Custom profile holding only the capability (role `kitchen` underneath) → 200.

## Front-end notes

- Banner: a single `<button aria-label={`Reservations, ${active} active`}>`; assert the label in E2E to prove the count, not just the render.
- Dialog reuses the project's existing `Modal` + semantic `<table>` + `Badge`; no new dependency.
- Row action accessible names include the customer: `Seat ${name}`, `Complete ${name}`, `Cancel ${name}`, `Edit ${name}`, `Delete ${name}`.
- `datetime-local` values round-trip through `new Date(v - v.getTimezoneOffset()*60000).toISOString().slice(0,16)`; send `.toISOString()` to the API.
- History page renders `action[0].toUpperCase()+slice(1)` badges — E2E must assert `Create`/`Status`, not the raw enum.
