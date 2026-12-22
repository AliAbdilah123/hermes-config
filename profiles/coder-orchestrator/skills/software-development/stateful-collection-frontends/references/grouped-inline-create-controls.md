# Inline creation in grouped collection views

Use this pattern when one collection is rendered in several grouped views (for example list sections, an effort matrix, and Kanban columns) and each group needs quick creation.

## Minimal implementation

1. Trace the canonical create path first. Reuse a date-aware or scope-aware create endpoint when it already creates or attaches the required parent container; do not duplicate parent creation in the client.
2. Define the smallest defaults object shared by all views (for example `status` plus optional `effort`). Map every visible group to persisted fields using the same mapping already used by drag-and-drop.
3. Keep one keyed title map and one keyed saving state in the page. Render one reusable compact form per group rather than duplicating submit logic.
4. Native form submission provides Enter behavior. Trim at submission, reject empty values, add an `sr-only` label and submit-button `aria-label`, and disable only the form being saved.
5. Clear that group's title only after successful creation. Preserve it on failure so retry does not lose user input. Refresh canonical data after success.
6. Render group shells and forms even when the entire collection or an individual group is empty. Avoid an outer `items.length > 0` branch that replaces all groups with one empty state.
7. For filtered or non-reorderable variants, render the same form in both branches and keep its defaults independent from the active filter.

## Verification

- Build and type-check the frontend.
- Exercise one group in every view and one completely empty date or scope.
- Confirm the record appears in the intended group and is attached to the intended parent/day.
- Confirm blank titles are rejected, Enter submits, double-submit is blocked, and failed submissions retain text.

## Pitfalls

- A display label is not a persistence value. Derive defaults from existing status/effort mappings, not labels.
- Completed or collapsed groups need a deliberate product decision: if creation is required for every group, keep the form discoverable when the group has no records.
- Optimistic insertion is usually unnecessary when a scoped canonical refresh is already cheap.
