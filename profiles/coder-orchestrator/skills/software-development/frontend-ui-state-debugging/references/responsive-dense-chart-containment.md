# Containing a 30-day bar chart without a chart library

CSS-only recipe for the "revenue trend overflows its card" class of bug, plus the geometry checks
that prove it. No dependency, no canvas, no charting package.

## Why it overflows

A flex row of `N` day columns each containing a centred `<small>` label has a **min-content width
driven by the longest label**, so 30 columns refuse to shrink and push past the card. A fixed
`width` on the bars does not help — the label, not the bar, sets the floor.

## The four rules that fix it

```css
/* 1. contain the overflow, do not propagate it */
.bar-chart-scroll { max-width: 100%; overflow-x: auto; overscroll-behavior-inline: contain;
                    scrollbar-width: thin; }

/* 2. dense mode gets a floor and a tight gap so 30 bars fit a scroll strip */
.bar-chart-dense { min-width: 720px; gap: clamp(2px, 0.4vw, 6px); padding-right: 26px; }

/* 3. let flex children shrink — without this the label still inflates the track */
.bar-chart-dense > div { min-width: 0; }

/* 4. keep each label on one line, and reserve edge room for the centred last label */
.bar-chart small { white-space: nowrap; }
.bar-chart-dense > div:not(:first-child):not(:last-child):not(:nth-child(5n + 1)) small {
  visibility: hidden;
}
```

`padding-right` on the dense chart is not cosmetic: a centred label on the final day overhangs its
own column by half its width and gets clipped at the scroll end. `padding-inline` on both sides also
works but wastes left gutter.

Label thinning must stay **presentation-only** — the value belongs on the `listitem`'s `aria-label`
(see `accessibility-and-derived-state-verification.md`), never solely in the thinned `<small>`.

## Verify with geometry, not screenshots alone

```js
const rows = await page.evaluate(() => {
  const chart = document.querySelector('.bar-chart');
  const scroll = document.querySelector('.bar-chart-scroll');
  const cb = chart.getBoundingClientRect(), sb = scroll.getBoundingClientRect();
  const labels = [...chart.querySelectorAll('small')]
    .filter(s => getComputedStyle(s).visibility !== 'hidden');
  return {
    pageOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    scrollable: scroll.scrollWidth > scroll.clientWidth + 1,
    items: chart.querySelectorAll('[role="listitem"]').length,
    named: [...chart.querySelectorAll('[role="listitem"]')].filter(e => e.getAttribute('aria-label')).length,
    clipped: labels.filter(s => { const r = s.getBoundingClientRect();
      return r.left < sb.left - 1 || r.right > sb.right + 1; }).length,
    outOfChart: labels.filter(s => { const r = s.getBoundingClientRect();
      return r.left < cb.left - 1 || r.right > cb.right + 1; }).length,
  };
});
```

Assert, at 1440 / 1024 / 390 px and 100% zoom, for both 7-day and 30-day modes:

- `pageOverflow === false` — the page never gains a horizontal scrollbar;
- `items === named === 7 or 30` — every value is still exposed;
- `outOfChart === 0` — no label escapes its own chart box;
- `clipped` counts only labels outside the *viewport* of the scroll container, which is expected
  mid-scroll but must be `0` at `scrollLeft = scrollWidth`.

Repeat with the strip scrolled fully right (`scroll.scrollLeft = scroll.scrollWidth`) and confirm the
final label is inside the viewport. That is the check that catches edge clipping.

## Iteration trap

`min-width` alone oscillates: too small and labels collide/wrap, too large and a desktop card still
scrolls. Solve collisions with `flex: 1` children + `min-width: 0` + `nowrap`, then pick the floor
from the *label* count, not the bar count. Re-run the geometry probe after every CSS edit — a
screenshot at one viewport hides the next breakpoint's regression.
