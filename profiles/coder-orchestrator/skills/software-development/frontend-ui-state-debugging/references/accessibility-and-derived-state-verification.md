# Accessibility and derived-state verification

Two failure classes that survive both unit tests and visual review. Both showed up in the same
change set; both were caught only by an independent reviewer reading the code.

## 1. Derived guidance that lies

A button is disabled by `A || B || C`. The helper text is then derived from the same combined
predicate. That is the bug: the combined predicate includes transient states (`busy`, `saving`,
`loading`) and already-satisfied states, so the message claims a prerequisite is missing when it
is not.

```tsx
// WRONG — busy makes the guidance claim the table was not selected
const createDisabled = !tableId || busy || business === 'all';
{createDisabled && <p id="hint">Select an available table to create a session.</p>}
<Button disabled={createDisabled} aria-describedby="hint" />
```

```tsx
// RIGHT — disable and explain are two predicates
const missing = [!tableId && 'select an available table'];   // prerequisites only
const createDisabled = missing.length > 0 || busy;           // disabling conditions
{missing.length > 0 && <p id="hint">{sentence(missing)}</p>}
<Button disabled={createDisabled}
        aria-describedby={missing.length ? 'hint' : undefined} />
```

Rules:

- Compute **list of missing prerequisites** separately from the **disabled** flag.
- Generate the sentence from that list so it is always exactly true and complete. Do not hardcode
  one clause per form when the form has three prerequisites; derive them and join them.
- Attach `aria-describedby` only while the guidance element is actually rendered. A dangling
  `aria-describedby` after the hint unmounts is an accessibility defect, not a no-op.
- Add one test per misleading direction: guidance visible before prerequisites, **absent** while
  busy with prerequisites satisfied, and button still disabled while busy.
- Same shape applies to zero-data states: a `0` or `null` sentinel is usually "not configured",
  not "configured with a zero target". `Object.hasOwn(...)` is not enough — require finite and
  strictly positive, otherwise render the unset state. Test the explicit stored `0`.

## 2. Accessible values that vanish

### Nested `role="img"`

A container with `role="img"` makes its descendants presentational. Wrapping per-bar
`role="img"` nodes inside a chart-level `role="img"` therefore hides every bar's label from
assistive technology, even though the DOM contains them.

Use `role="list"` + `role="listitem"` with an `aria-label` per item for data visualisations that
must expose each value, and mark the decorative bars `aria-hidden="true"`.

### `visibility: hidden` label thinning

The common dense-axis fix — hide every Nth label with CSS:

```css
.bar-chart-dense > div:not(:first-child):not(:nth-child(5n + 1)) small { visibility: hidden; }
```

`visibility: hidden` removes the element from the accessibility tree. If the value lives only in
that `<small>`, most data points become unreadable to screen readers while the visual chart looks
correct.

Fix by putting the value on the item itself, independent of the thinned visual label:

```tsx
<div role="listitem" aria-label={`12 Nov · Rp 450.000`}>
  <span aria-hidden="true" style={{height: `${pct}%`}} title={idr(total)} />
  <small>{label(day)} · {idr(total)}</small>   {/* thinned visually, still visible to AT if needed */}
</div>
```

### The test that does not catch it

`expect(item).toHaveTextContent(/Rp/)` passes on `visibility: hidden` text — `textContent` reads the
DOM, not the accessibility tree. Assert the accessible name instead:

```ts
expect(within(chart).getAllByRole('listitem'))
  .toHaveLength(30);
expect(within(chart).getAllByRole('listitem')[7])
  .toHaveAccessibleName(/Rp/);
expect(within(chart).queryByRole('img')).not.toBeInTheDocument();  // no nested images
```

## Checklist for any "every value stays accessible" claim

- [ ] Query by role and assert **accessible names**, never `textContent`, for the claim.
- [ ] Assert no ancestor with `role="img"` swallows the descendants.
- [ ] Assert the decorative geometry (`span`/bar) is `aria-hidden`.
- [ ] Grep the CSS for `visibility: hidden` / `display: none` on any element carrying the value.
- [ ] Confirm truncation/thinning affects presentation only.
