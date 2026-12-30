# Day strip: equal nav tiles + per-day completion bars

Session evidence: GoalGuide (`~/projects/goal-guide`, React + Tailwind v4 + Node/SQLite API,
`goal-guide.service` :8145 behind nginx). Request was a single sentence:
"make this section neater (make the navigation button of same size but different color),
and indicate the completeness progress of each visible date".

## Shared predicate, not a second opinion

The strip must agree with the "Completed" section and the header counter. Those already existed
in `src/App.tsx` as `logUnits` / `todoSkipped` / `todoComplete`, so server-side day counts had to
reuse them rather than re-deriving "done".

Move the three functions to a shared module (`server/domain/completion.ts`), import it from both
`server/index.ts` and `src/App.tsx` (a relative import reaches outside `src`, which is fine for a
pure type-and-function module; `tsconfig` include stays as is), and delete the client copies.
Kept working:

- `logUnits` depends on the criterion-note encoding, so `criterionRef` moves with it.
- Generics keep the client's richer `Log`/`Criterion` types assignable:
  `logUnits<L extends CompletionLog, C extends CompletionCriterion>(logs: L[], criteria: readonly C[])`.
  Without `readonly` the api's `store.listCriteria()` returning `{id: unknown,...}` needs a cast at
  every call site; one `as CompletionCriterion[]` at the server boundary is enough.

## Server: extend the day response, do not add a route

Add `week` to `/api/todos/today`:

```ts
const todoNodes = nodes.filter((n) => n.kind === 'todo');
const ruleOf = (id: string) => rules.find((r) => r.nodeId === id);
const dueOn = (day: string) => todoNodes.filter((n) => {
  const rule = ruleOf(n.id); return rule && isDueOn(rule, day, n.startDate, n.endDate);
});
const week = Array.from({ length: 7 }, (_, i) => {
  const day = new Date(new Date(`${date}T12:00:00Z`).valueOf() + (i - 3) * 864e5).toISOString().slice(0, 10);
  const all = store.listLogs(userId).filter((log) => log.localDate === day);
  const due = dueOn(day);
  return { date: day, due: due.length, done: due.filter((n) =>
    todoSkipped({ logs: all.filter((l) => l.nodeId === n.id) }, day) ||
    todoComplete({ rule: ruleOf(n.id)!, criteria: store.listCriteria(n.id, userId) as CompletionCriterion[],
                   logs: all.filter((l) => l.nodeId === n.id) }, day)).length };
});
```

The window is centred on the requested date (`i - 3`), matching the client's `days` array, so the
counts line up with whatever the strip shows even after week navigation.

### Route-ordering trap

`/api/todos/summary` placed after `const todoDetailMatch = url.pathname.match(/^\/api\/todos\/(?!today$)([^/]+)$/)`
never ran: the lookahead only spares the literal `today`, so `summary` was captured as a todo id and
every request returned `400 {"error":"Todo not found"}`. That reads like an auth/migration bug and
cost a detour through `store.createLog` / `getNode` debugging. Specific subroutes go **before** the
parameterised matcher — or, better, disappear into the endpoint that is already fetched.

### Why not a second request

A separate `useLoad('/api/todos/summary?...')` in `Today` doubled `api.get` calls and broke ~20
existing UI tests with `expected "get" to be called 2 times, but got 4`, plus one
`Cannot read properties of undefined (reading 'find')` once the new component read `week.data.days`
before the first fetch resolved. Fold the data into the existing response and read
`data.week?.find(...)` defensively; then `reload = load` and no extra effect is needed.

## Client markup

```tsx
<div className="grid grid-cols-9 gap-1.5 max-[800px]:grid-cols-7">
  {nav(-1, 'Previous week', ChevronLeft)}
  {days.map((day, index) => { /* card */ })}
  {nav(1, 'Next week', ChevronRight)}
</div>
```

- `grid-cols-7` on the existing mobile breakpoint because the two outer day cards are already
  `hidden` there; the arrows must stay (they were the only way to move the strip).
- Card: `flex h-16 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5`; weekday
  `text-[11px] font-medium opacity-70`, date `font-mono text-sm font-semibold leading-none`.
- Track: `mt-auto h-1.5 w-full overflow-hidden rounded-full`, `bg-white/30` when selected else
  `bg-[var(--line)]`. Fill: `bg-[var(--success)]` at 100%, `bg-white` when selected, else
  `bg-[var(--primary)]`, width `${percent}%` with no minimum.
- Arrows (same track, different colour): `h-16 rounded-lg border-[var(--line)] bg-[var(--soft)]
  text-[var(--muted)] hover:border-[var(--primary)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]`
  with `<Icon className="size-6" strokeWidth={2.5}/>`.
- Today dot: `absolute left-1 top-1 size-1 rounded-full bg-current`. It sat top-right before and
  visibly collided with the card's rounded corner on the selected card.
- Accessible name stays the plain formatted date; exact counts go in `title`. A test already
  asserted a button named `Tuesday, December 29, 2026`, so appending counts to `aria-label` broke it.

## Verification actually used

1. `npx tsc --noEmit` + `npx vitest run` (111 passing, incl. new `week` assertions).
2. `npm run build` (includes both typechecks) → `sudo -n systemctl restart goal-guide.service`
   (nginx serves `dist/` directly, so no publish step).
3. Throwaway account via the public API, seeded progress on a few days with `POST /api/todos/:id/logs`
   so the bars differed, then loaded the real page.
4. Per-card fill widths from the live DOM: `52, 26, 52, 27, 0, 0, 0` px on 104 px tracks, matching
   `2/4, 1/4, 2/4, 1/4, 0` exactly, and all nine tiles 114 × 64 px.
