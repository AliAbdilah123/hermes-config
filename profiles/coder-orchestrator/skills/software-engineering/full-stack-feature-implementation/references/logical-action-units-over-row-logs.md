# Logical action units over row-based logs

Use when one user action persists multiple rows (for example, one row per scoring criterion), but product language and interaction treat that action as one log.

## Model the UI unit explicitly

- Do not count persistence rows directly.
- Group rows into a logical action unit using the strongest durable correlation key available (an explicit action/group ID is best).
- If the current schema has no group ID, use only a narrowly valid domain invariant (for example, at most one active row per criterion per todo/day). Document the ceiling and add a group ID when multiple same-day actions must coexist.
- Keep genuinely independent rows, such as repetition logs, as separate units.

A unit should carry:

- stable UI key;
- all backing rows;
- display label assembled from its rows;
- editable domain fields;
- whether the whole unit can be deleted or edited.

## Unit-level interaction

- Render one clickable item per unit, not one item per backing row.
- Open one accessible dialog for the unit.
- Save every backing row through the existing update endpoint, preserving structural metadata embedded in fields such as criterion prefixes while replacing only user-editable text.
- Undo/delete the entire unit, not an arbitrary row from it.
- Reload after the grouped mutation and show a single unit-level error.

If the API only supports individual row updates, sequential calls are the minimum compatible implementation, but they are not atomic. Add a transactional unit endpoint when partial updates would cause material inconsistency or data loss.

## Focused verification

Write the failing UI tests first:

1. multiple criterion rows render and count as one unit;
2. independent repetition rows remain separate units;
3. clicking a unit opens a named accessible dialog;
4. saving maps edited fields back to every expected row;
5. unit Undo deletes all backing rows;
6. metadata prefixes survive note edits.

Then run focused tests, the full suite, typecheck/build, and `git diff --check` before release.
