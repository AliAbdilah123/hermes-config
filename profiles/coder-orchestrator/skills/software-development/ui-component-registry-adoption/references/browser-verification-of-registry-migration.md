# Verifying registry-migrated UI with browser tools (session detail)

Source session: BranchLog / `~/projects/goal-guide`, MagicUI + shadcn migration. Codex completed the
rewrite with `tsc`, `npm test` (16 passing) and `npm run build` all green — and the mindmap node
cards were still visibly broken. This file records the verification loop that actually caught it and
the vision-model failure modes that nearly sent the fix in the wrong direction.

## 1. Green build ≠ correct layout

The only defect that survived all three canonical checks:

```
MagicCard className="flow-node rounded-[10px] border-border"
  → MagicCard renders <div className="relative z-40">{children}</div>
  → .flow-node { padding:14px; display:grid; gap:5px } applied to the OUTER box
  → badge / <strong> / <small> landed in the inner wrapper as inline siblings
  → one collapsed line, description overflowing the border, ⋯ button on top of the title
```

`tsc` cannot see it, jsdom tests cannot see it, the CSS bundle is valid. Only a screenshot of the
composite component caught it.

**Rule:** after any registry migration, screenshot the most structurally complex card in the app
(the flow node, the detail panel, the todo card) — never just the page shell or the login screen.

## 2. DOM probes that settle "is this real?" in one call

### Scrim / overlay actually present?

```js
(() => {
  const ov = document.querySelector('[data-radix-dialog-overlay], div.fixed.inset-0.z-40');
  if (!ov) return 'no overlay element';
  const cs = getComputedStyle(ov), r = ov.getBoundingClientRect();
  return { cls: ov.className, bg: cs.backgroundColor, opacity: cs.opacity,
           z: cs.zIndex, rect: [Math.round(r.width), Math.round(r.height)] };
})()
```

Real result in this session: `{ bg: "oklab(0 0 0 / 0.5)", opacity: "1", z: "40",
rect: [1280, 633] }` → the scrim existed and was opaque. A vision model had twice reported
"no backdrop/scrim, the page behind is at full brightness". Confirm with pixels when in doubt:

```python
from PIL import Image
im = Image.open(screenshot_path).convert("RGB")
for pt in [(30, 300), (640, 20), (1180, 300)]:   # points outside the dialog
    print(pt, im.getpixel(pt))
# (30,300) (125,125,125) → #7d7d7d, i.e. #fafafa dimmed by 50% black. Scrim is fine.
```

### Is that "stray element" real?

```js
document.elementsFromPoint(x, y).slice(0, 6).map(e => ({
  tag: e.tagName, cls: e.className.toString().slice(0, 120),
  txt: e.textContent.trim().slice(0, 40),
  rect: (r => [r.x|0, r.y|0, r.width|0, r.height|0])(e.getBoundingClientRect()),
}))
```

A vision model flagged "an unlabelled blue pill on the right edge of every todo card — a dead
affordance, likely a lost icon". The probe returned a `<span class="font-mono text-[28px]
font-bold text-primary">0</span>` at 17×58px: the card's own `0` rep counter in Space Mono.

**Rule:** treat a vision model's *structural* claims (element missing / stray element / broken
alignment) as a hypothesis to probe, not a finding. Its *textual* reading (labels, copy, counts,
which tab is active) is usually reliable and much cheaper than a DOM crawl.

### Dialog / menu accessibility survived the restyle?

`browser_snapshot` is the cheapest assertion — after restyling a Radix dialog the ref tree should
still show `dialog "Add child node"`, `heading`, `group "Node type"` with two buttons, and
`button "Cancel"` / `button "Create node"`. If roles vanish, the restyle replaced a Radix part with a
plain div.

## 3. Functional smoke test + cleanup

Do this through the real UI, then verify the store from the API:

1. Create a node via the add-child dialog → `document.querySelectorAll('.react-flow__node')` count +1.
2. Log a rep → progress ring `role=progressbar` `aria-valuenow` goes `0 → 50`.
3. Clean up via the app's own API in `browser_console`, so the QA account you registered doesn't
   pollute the data:

```js
const tree = await fetch('/api/tree').then(r => r.json());
const qa = tree.nodes.find(n => n.title === 'QA magic node');
await fetch('/api/nodes/' + qa.id, { method: 'DELETE' });
const after = await fetch('/api/tree').then(r => r.json());  // back to 5 nodes
```

Same for logs: `GET /api/todos/today`, `DELETE /api/logs/<id>` per log, re-check lengths are `0`.

Note the UI's own optimistic/stale state: after deleting the log through `fetch` the
`aria-valuenow` still read `50` because the page had not refetched. Delete through the UI's Undo
button when you need the DOM assertion; delete via `fetch` only for data cleanup and assert with the
API response instead.

## 4. Delegation review checklist (after Codex hands the tree back)

- `git status` — did it commit? (It was told not to. Confirm.)
- `grep -rn` for every deleted symbol (`magic.tsx` exports, `.button`, `.segmented`) to prove nothing
  still imports them.
- `wc -l src/styles.css` — is the claimed shrink real, or did legacy rules get paraphrased into
  new ones?
- Diff the test file: were assertions rewritten to roles/text, or silently deleted?
- Re-run all three checks yourself; a delegate's summary is a self-report.
