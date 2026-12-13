---
name: accessible-chart-rendering
description: Build and verify dense time-series charts that stay contained at every viewport while every data point keeps an accessible name; includes the label-thinning and test-assertion traps.
version: 1.0.0
metadata:
  hermes:
    category: software-development
    tags: [charts, accessibility, responsive, dashboards, a11y, data-viz]
---

# Accessible dense chart rendering

Use when a dashboard renders many points (30-day revenue, hourly histograms, per-day
volume) and must survive both narrow viewports and screen readers. These two
requirements fight each other: the visual fix (hide most labels) and the semantic fix
(keep every value) are usually implemented in the same element, and the naive
version silently destroys one of them.

## Containment: scroll the chart, never the page

A flex row of N day columns with a label each will overflow its card at every zoom
level. Resize the card and it just overflows something else. The reliable shape is a
scroll wrapper around a minimum-width plot:

```css
.chart-scroll { max-width: 100%; overflow-x: auto; overscroll-behavior-inline: contain; scrollbar-width: thin; }
.chart-dense   { min-width: 720px; gap: clamp(2px, .4vw, 6px); padding-right: 26px; }
.chart-dense > div { min-width: 0; }
.chart-dense span  { width: min(22px, 90%); }
```

- `max-width: 100%` + `overflow-x: auto` contains the overflow inside the card.
- The `padding-right` gives the final centered label room; without it the last date
  sits flush against the card edge and reads as clipped.
- `overscroll-behavior-inline: contain` stops a horizontal drag inside the chart from
  chaining out to the page/back-navigation gesture.

Verify empirically, not by eye. Measure page overflow and card overflow separately at
390 / 768 / 1024 / 1440:

```js
const d = document.documentElement, sc = document.querySelector('.chart-scroll');
({ pageOverflow: d.scrollWidth > d.clientWidth + 1,
   chartScrolls: sc.scrollWidth > sc.clientWidth + 1 })
```

Page overflow must be `false` at every width; the chart scrolling is expected below
its `min-width`.

## Thinning labels must not thin the accessible values

The trap: hiding labels with `visibility: hidden` also removes them from the
accessibility tree, so the screen-reader user loses the data the visual user kept.

```jsx
// wrong — container is an image, so children are presentational
<div role="img" aria-label="Revenue by day">
  {series.map(x => <div><span role="img" aria-label={...}/><small>{day}</small></div>)}
</div>

// right — a list; each item carries the full value, the visual is decorative
<div role="list" aria-label="Revenue by day from A to B">
  {series.map(x => (
    <div role="listitem" aria-label={`${label(x.day)} · ${money(x.total)}`}>
      <span aria-hidden="true" style={{height: pct}} title={money(x.total)} />
      <small>{label(x.day)}</small>
    </div>
  ))}
</div>
```

Rules:

- A container with `role="img"` makes its subtree presentational. Never nest
  per-point `role="img"` or any informative text inside one.
- Put the full `date · value` pair in the list item's accessible name, not in text
  that CSS may visually hide.
- The bar `<span>` is `aria-hidden` — its height encodes nothing a reader can use.
- Restrict visual thinning to a `:nth-child` selector on `small` so the accessible
  name is unaffected.

## Test the accessible name, not `textContent`

`textContent` includes `visibility: hidden` text, so a `textContent` assertion passes
on a chart where nobody can read anything. Assert the exposure instead:

```js
const items = within(chart).getAllByRole('listitem');
expect(items).toHaveLength(30);
items.forEach(item => expect(item).toHaveAccessibleName(/^\d{1,2} \w+ · Rp/));
expect(within(chart).queryByRole('img')).not.toBeInTheDocument();
```

Asserting the count plus a per-item accessible-name pattern catches both failure
modes: labels thinned too far, and values dropped from the tree.

## Adjacent product-state traps worth fixing in the same pass

These surfaced alongside chart work and each had a review-visible defect:

- **Unset configuration vs. zero value.** `targets[tenant] === 0` means "not
  configured", not "0% achieved". Gate on `Number.isFinite(v) && v > 0`, render a
  setup prompt instead of a 0% progress bar, and consider the setup link only for
  users holding the capability that can actually change it.
- **Capability-gate every CTA.** An empty state that links to a route the viewer
  cannot open is a dead end. Mirror the existing capability check used for the
  destination route.
- **Relative time.** `Math.round` turns 59m30s into "1 hour ago". Use `Math.floor`
  and note the branch (`<60 → minutes`, `<24 → hours`, else days`). Test it with a
  frozen clock (`vi.spyOn(Date,'now')`), not a fixture derived from live `Date.now()`.
- **Disabled-button guidance.** Native `disabled` plus `aria-describedby` pointing at
  a visible line that names the *exact* missing prerequisites ("add an item and select
  a table"). Derive the list from the actual guard conditions so it cannot drift, and
  keep `busy` separate from "prerequisite missing" — claiming a field is unselected
  while the request is simply in flight is a lie the user can see.

## Verification order

1. Focused component test asserting accessible names and item counts.
2. Full suite + typecheck + build.
3. Publicly deployed browser probe at 390 / 768 / 1024 / 1440 measuring page overflow,
   chart scrollability, and visible-label clipping.
4. A vision pass on a screenshot of the chart container at desktop and mobile —
   geometry checks miss "labels wrap to three lines" and "the scroll has no affordance".
