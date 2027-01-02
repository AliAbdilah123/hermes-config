# Retiring a config item without deleting it (soft-hide)

Use when the user says anything like "hide it, I don't need it anymore, but past records still reference it".
Deleting rows breaks history; leaving them visible keeps polluting new entries. The answer is a `hidden` flag,
never a delete. This is the additive twin of `archive`-instead-of-delete.

## Shape of the change (smallest working diff)

1. **Schema: one nullable boolean, migrate forward.**
   - New tables: column in the `CREATE TABLE`.
   - Existing tables: `PRAGMA table_info(<t>)` guard + `ALTER TABLE <t> ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`
     (`NOT NULL DEFAULT 0` so old rows and old JSON imports stay valid with zero backfill).
   - Nested children (e.g. a criterion's scores) live in the existing `levels_json` blob: add `hidden?: boolean` to the
     JSON type. No migration needed for JSON — absent means visible.
2. **Server round-trip.** Persist `hidden` on save, return `Boolean(row.hidden)` on read, and carry it through
   JSON export *and* import (import of old backups yields `0`/undefined -> visible).
3. **Two different filter scopes — this is the whole trick.**
   - *New-entry paths* filter to visible: manual submit, "log defaults", the background auto-log scheduler,
     completion checks, default chips.
   - *History/label paths stay unfiltered*: anything that renders a past record must still resolve the hidden item's
     name and score label, otherwise old rows render as `undefined` or a bare number.
   - Implement as two named helpers next to the shared domain code (`visibleCriteria`, `visibleLevels`,
     `allCriteria`) and route every call site explicitly. Do not add an optional `includeHidden` boolean at call
     sites — you will miss one, and the miss will be a silent `undefined` in a label.
4. **Default/fallback integrity.** If the hidden item was the default (or the currently selected value), promote the
   next visible sibling and rewrite `defaultValue` in the same update. A default pointing at an invisible option
   produces an unselectable-but-required field.
5. **Guard the degenerate case at the trust boundary.** Reject a save that leaves a *visible* parent with zero visible
   children ("Each visible criterion needs at least one visible score"). Validate *before* opening the transaction so
   the error is the real error and not a mid-transaction abort.
6. **Completion semantics.** Completion should check only visible items, and accept a stored value only if it matches
   a visible child value — so a day logged before the hide still counts, and a hidden criterion cannot block a day.
7. **UI affordance.** `Eye`/`EyeOff` icon buttons with `aria-label={Show|Hide} criterion <name>` / `... score <label>`
   and `aria-pressed`, plus a non-colour cue on the card (dashed border + reduced opacity) and one plain sentence:
   "Hidden from new logs. Past logs that reference it are kept."

## Pitfalls that actually bit

- **Widening a shared domain type breaks the client.** The completion helper's criterion type is imported by the front
  end; adding `hidden` there but forgetting `isDefault` (used by client default-picking) fails `tsc` in the app, not the
  server. Keep the domain criterion type a superset of everything both sides read.
- **`levels[0]`-style indexes go stale once an array has hidden members.** Compute the index against the full array
  (`criterion.levels.indexOf(pickedLevel)`) whenever the value is stored by position, e.g. log notes encode the level
  index (`criterion:<id>:<index>`); filtering the array first silently shifts every stored reference.
- **Empty-array saves defeat rollback tests.** Tightening save validation turns an old test that saved
  `levels: []` (just to trip a DB trigger) into a validation error. Update the fixture to a valid payload rather than
  weakening the new guard.
- **One-line methods + blind patch = duplicated code.** In a file written as one statement per line, an anchor that
  also occurs inline elsewhere matches twice; the "insert" lands inside the other method. Prefer anchors that include
  the enclosing method name, then `grep -n` the file to confirm the edit landed once at the intended indentation.

## Verifying it end to end (public, no local shortcuts)

1. Register a throwaway account through the real public URL (unique email with a timestamp), never a seeded local user.
2. Drive the real dialog: toggle the eye, save, confirm the API payload (`GET /api/nodes/<id>/criteria`) shows the flag,
   and confirm the JSON export carries it.
3. Log from the Today screen, then assert *server state* rather than pixels — run `fetch()` calls inside
   `browser_console` and read `logs[].note` / `value` for the day. This catches "posted 1 entry, should be 2" bugs
   that a screenshot cannot.
4. Re-open a past log's edit dialog and confirm the hidden item is still listed with its stored value selected —
   that is the actual user requirement ("still needed for past log relation").
5. Modal screenshots get clipped: `el.scrollIntoView({block:'center'})` inside `browser_console`, wait ~300ms, *then*
   call `browser_vision`, otherwise the section under review is below the fold and the analysis says "not visible".
6. Deploy = build + restart the unit + health check + re-run the browser flow against the public host. Commit last;
   if the repo has no remote, say "commit-only" instead of claiming a push.
