# Interaction affordance audit (cursor / hover)

Companion to the "Missing interactive affordances" section of SKILL.md.

## Symptom

User: "why don't buttons change the pointer on hover? Isn't that common practice, don't you use
Magic UI for buttons?"

Clicking works. Only a few controls (text links, Radix select triggers, dropdown menu items) show
`cursor: pointer`; plain `.button.primary`, `.icon-button`, `.segmented button` do not.

## Root cause

Browsers default `<button>` to `cursor: default`. If the stylesheet never declares a base rule,
only selectors that explicitly wrote `cursor:pointer` react. In this session `styles.css` had
exactly three such declarations, all on bespoke component classes — nothing base-level.

`grep -n "cursor" src/styles.css` returning 3 hits on niche selectors (and `cursor:wait` on a
disabled state) is the fastest confirmation.

## Probe (browser console, no deps)

```js
(() => {
  const out = [];
  document.querySelectorAll('button,a[href],[role=button]').forEach(el =>
    out.push(`${el.tagName}:${getComputedStyle(el).cursor}:${(el.textContent||'').slice(0,20)}`));
  const d = document.createElement('button'); d.disabled = true;
  document.body.appendChild(d);
  out.push('disabled-probe:' + getComputedStyle(d).cursor);
  d.remove();
  return out;
})()
```

Expected before fix: `BUTTON:default:Sign in`. Expected after: `BUTTON:pointer:Sign in` plus
`disabled-probe:default`.

## Fix

One base rule next to the reset:

```css
button:not(:disabled),[role=button]:not([aria-disabled=true]),a[href]{cursor:pointer}
```

- `[role=button]` catches Radix/custom elements; `a[href]` excludes placeholder links.
- Excluding disabled (and `aria-disabled`) keeps a pointer off dead controls — the mirror-image
  complaint. Pair with `button:disabled{cursor:default}` semantics rather than fighting them.
- Do **not** touch `cursor` per component afterwards; the base rule plus existing
  `cursor:wait`/`cursor:not-allowed` overrides already win by specificity where intended
  (`:disabled` pseudo-class outranks `:not(:disabled)` only when the excluded branch matches, so
  express the "not allowed" state as `cursor:not-allowed` on `:disabled` if the design wants it).

## Why not Magic UI

Inspect `package.json` before answering a "why don't you use X library" question. That project
deps were Radix primitives + lucide + xyflow; buttons were hand-written CSS classes styled to
*match* a Magic UI visual language — no component kit present. Installing shadcn/Magic UI to gain
a hover cursor would swap one CSS line for a dependency, a build change, and a visual regression
risk. Answer the affordance question directly, then state the simplification in the closing note
(`skipped: <lib>, add when the app adopts a component kit`).

## Verification ladder

1. `npm run build` (or project build) — the CSS hash in `dist/assets/*.css` changes.
2. `curl -s <public-url>/assets/<new>.css | grep -c "cursor:pointer"` — proves the deployed bundle
   carries the rule, not just local source.
3. Restart the service that serves the SPA if it is binary-embedded or copies `dist/`.
4. Re-run the console probe on the **public URL**, including the synthetic disabled-button check.
5. Changelog entry + commit.
