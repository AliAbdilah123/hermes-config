# Date-strip navigation, per-day completeness, and header progress

Use this pattern when a dated strip (week selector, calendar rail, day tabs) needs to
(a) make its prev/next affordance read as navigation, and (b) show how complete each
visible date is, without adding a second fetch.

## Geometry: same size, deliberately different treatment

"Same size but different colour" means keep the tile's **box** identical and change
**fill, border, and icon weight** — not the footprint:

- keep one grid: `grid-cols-9` for `[prev][7 days][next]` (or `grid-cols-7` when the
  outer two days collapse at narrow widths). Equal columns are what makes the arrows
  the same size as cards without hardcoded widths.
- nav tile: muted fill (`bg-[var(--soft)]`), line-coloured border, muted icon at a
  heavier stroke (`size-6 strokeWidth={2.5}`), hover promoting to primary.
- day tile: white/outline, or solid primary when selected.

If the arrows get the *same* fill and border as day cards they read as two empty day
slots. Verified with a vision pass: identical treatment → "nine days, two blank".
Same geometry + muted treatment → "clearly navigation".

## Completeness per visible date

Prefer a thin bar under the date over a percentage number:

- track `h-1.5 rounded-full` in the muted/line colour;
- fill in primary, `bg-[var(--success)]` at 100%;
- on the selected (solid primary) card invert the fill to white and lighten the track;
- render the track always, but render the **fill only when `due > 0`**;
- keep the exact accessible name as the plain date (`Tuesday, December 29, 2026`) and
  put the detail in `title` (`… · 2 of 4 complete`). Folding counts into `aria-label`
  breaks any existing test that selects the day by accessible name.

**Do not floor the fill width.** `Math.max(percent, 6)%` produced a stub that read as
"partly done" on 0% days and as fill "at the wrong end" of the track. Zero must be
visibly empty; a legend/tooltip carries the exact number.

## Reuse the existing endpoint instead of adding a summary route

The strip already loads the selected day from `/api/todos/today`. Add a `week` array of
`{ date, due, done }` to that same response and derive all seven tiles from it.

A parallel `/api/todos/summary?from=…&to=…` request is the wrong shape here because:

- it doubles the requests the page makes on every scroll/date change;
- UI tests that assert `expect(get).toHaveBeenCalledTimes(2)` and that stub one
  `mockResolvedValue` for every URL suddenly see interleaved calls and objects with the
  wrong shape;
- a shared 7-day window is always exactly what the strip needs, so it is not
  independent data.

Guard the new field at the render boundary (`data.week?.find(…)`) — old fixtures and
cached responses will not carry it.

## Share completion logic instead of copying it

`todoComplete` / `todoSkipped` / `logUnits` existed only in the SPA. Move them into
`server/domain/completion.ts` and import from both sides so "complete" cannot drift
between the bar and the card:

```ts
export function logUnits<L extends CompletionLog, C extends CompletionCriterion>(
  logs: L[], criteria: readonly C[]
) { … }
```

TypeScript friction and fixes:

- The store returns `unknown`-ish rows for criteria; cast **once** at the call site
  (`store.listCriteria(id, uid) as CompletionCriterion[]`) rather than weakening the
  helper with an index signature (`[key: string]: unknown`), which fails to satisfy the
  concrete `levels` shape.
- Use `readonly C[]` for parameters so both mutable (`Criterion[]`) and readonly
  call sites typecheck.
- Generic `L extends CompletionLog` keeps the caller's richer `Log[]` type intact so
  `TodayLogUnit` and friends still accept the result.

## Route-order pitfall in a hand-rolled router

A new literal `/api/todos/<name>` route registered in the same `if` chain as a generic
`/^\/api\/todos\/(?!today$)([^/]+)$/` matcher will be swallowed by the generic one and
surface as a bogus `Todo not found` 400 (the segment is looked up as an id). Place the
literal route **before** the generic matcher and extend the lookahead
(`(?!today$|summary$)`) if it stays. This is worth internalising: with no router, a
passing build plus a plausible 400 means ordering, not logic.

## Header status: count above a bar, no label word

When asked to "remove the label and add progress", stack it:

```
  12/16        ← mono, tabular-nums, semibold
  ▁▁▁▁▁▁▁▁     ← same track/fill treatment as the day cards
```

Drop the word ("logged") from the visible text but keep it in the accessible name
(`role="progressbar"`, `aria-label="12 of 16 logged"`, `aria-valuenow`). Choosing the
horizontal bar over a ring/circle keeps one progress vocabulary on the page; say plainly
that the ring was the alternative not taken.

## Verification that actually proves it

`getBoundingClientRect` in `browser_console` beats describing a screenshot — vision
summaries of small UI detail are unreliable and will invent defects.

```js
[...document.querySelectorAll('[aria-label="Choose day"] button')].map(b => ({
  label: b.getAttribute('aria-label'), title: b.getAttribute('title'),
  w: Math.round(b.getBoundingClientRect().width),
  h: Math.round(b.getBoundingClientRect().height),
  track: Math.round(b.querySelector('span[aria-hidden]')?.getBoundingClientRect().width || 0),
  fill: Math.round(b.querySelector('span[aria-hidden] span')?.getBoundingClientRect().width || 0),
}))
```

Assert: every tile reports the same `w`/`h` (measured 114×64 for all nine), each fill
pixel width matches `done/due` against the track width, and the date glyph box leaves
real padding inside the card (measured 36 px in a 114 px tile after dropping to
`text-xs` with `px-1.5`).

Cross-check the numbers against the API (`week` entries) so the bar and the tooltip
cannot disagree, and finish with one vision pass for the holistic read ("does this look
tidy / do the arrows read as navigation").

## Pitfalls

- Reaching for a new endpoint before checking whether the existing payload can carry
  the field.
- Letting the generic `/api/todos/:id` matcher eat a new literal sibling route.
- Flooring a 0% progress fill so empty days look partly done.
- Nesting the count inside `aria-label` and breaking accessible-name selectors.
- Changing arrow *geometry* when the request was arrow *colour*.
