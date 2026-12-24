# Duplicate ordinal values make multiple options look selected

## Trigger

Use this check when a supposedly single-choice group highlights several or every option at once.

## Root cause pattern

A renderer often uses value equality:

```tsx
aria-pressed={selected[criterion.id] === level.value}
```

When multiple persisted labels share one value, every matching button appears selected. This is a data-integrity issue, not primarily CSS or component-state drift.

## Diagnosis

1. Read the actual selection predicate.
2. Inspect the exact API or persisted option payload for the affected record.
3. Compare labels and values; duplicate values confirm the cause.
4. Trace create/edit requests to the shared save boundary where duplicates entered storage.

For SQLite JSON fields, query the affected row and inspect both the default value and serialized levels.

## Minimal durable fix

- Repair the affected persisted data so every ordinal option has a unique value.
- Enforce uniqueness at the shared save boundary, covering every create/edit caller.
- Preserve already-unique custom scores.
- If duplicates exist and product semantics are ordered categories, normalize deterministically by display order to `1..n`; otherwise reject with a clear validation error.
- Keep the default value valid. If duplicates made the intended default ambiguous, preserve the first matching option only when that rule is explicit; otherwise require user choice.

Do not switch identity to labels or array indexes: labels are editable and indexes can change. Logs and analytics should continue to use stable persisted values.

## Regression and delivery checks

- Save five labels all carrying value `1`; assert read-back values are `1,2,3,4,5`.
- Assert valid unique custom values remain unchanged.
- Run focused and full checks, then read back repaired runtime data.
- After deployment, verify exactly one option has `aria-pressed=true` in the public UI.
