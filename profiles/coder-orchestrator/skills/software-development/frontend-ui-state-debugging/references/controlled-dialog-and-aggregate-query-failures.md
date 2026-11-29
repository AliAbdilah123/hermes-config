# Controlled dialogs and aggregate-query page failures

## Mounted edit dialog never opens

When an edit button sets `editing` and conditionally mounts a dialog, but clicking appears inert:

1. Trace edit button → `setEditing(item)` → dialog mount → dialog `open` prop/state.
2. Check whether the mounted edit dialog initializes private `open = false` and has no trigger. Conditional mounting alone does not open a controlled Radix/shadcn dialog.
3. Prefer one explicit contract:
   - parent owns `open={editing !== null}` and clears `editing` in `onOpenChange(false)`, or
   - dialog accepts a documented `defaultOpen` for one-shot mounting.
4. For components supporting both create-trigger and parent-driven edit modes, add controlled `open`/`onOpenChange` props while retaining internal state only as the uncontrolled fallback.
5. Regression test: click Edit, assert the prefilled dialog is visible, close it, reopen it for another record, save, and assert the correct row/card updates.

Minimal shape:

```tsx
const [editing, setEditing] = useState<Item | null>(null)

{editing && (
  <ItemDialog
    item={editing}
    open
    onOpenChange={(open) => !open && setEditing(null)}
    onSaved={(saved) => {
      patchItem(saved)
      setEditing(null)
    }}
  />
)}
```

## Generic error on pages backed by several queries

When a page launches several independent queries and renders one “Something went wrong” state:

1. Enumerate every enabled query for the current role.
2. Inspect the actual failed request status/body and server log before changing behavior.
3. Do not infer the backend fix from the aggregate UI error.
4. Ensure error selection includes every enabled query, not only the first few in source order.
5. Ensure Retry refetches every enabled query; a partial retry can leave the page permanently failed after the root problem is gone.
6. Preserve role gating: never call manager-only endpoints for ordinary members merely to simplify the query array.
7. Add a focused test where each dependency fails in turn and verify the error is surfaced and Retry invokes that dependency.

Construct one role-aware query list and derive loading, error, and retry from that same list. This prevents the three branches from drifting apart.
