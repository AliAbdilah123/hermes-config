# MagicUI + shadcn adoption into a Vite/React app (session detail)

Source session: BranchLog (`~/projects/goal-guide`), request "Refactor all components to use magicui
components". Repo had no Tailwind, no component library — one hand-written minified `src/styles.css`
with `.button`, `.icon-button`, `.text-button`, `.segmented`, `.magic-card`, `.dialog-*`, `.auth-card`,
`.field` classes, plus a local `src/components/magic.tsx` that faked Magic UI component names with
plain divs (`MagicCard`, `DotPattern`, `BorderBeam`, `BentoGrid`, `CircularProgress`).

## Real package versions resolved at the time

| package | version |
|---|---|
| tailwindcss / @tailwindcss/vite | 4.3.5 |
| motion | 15.0.3 |
| class-variance-authority | 0.7.1 |
| tailwind-merge | 3.7.3 |
| tw-animate-css | 1.5.0 |
| @radix-ui/react-slot | 1.5.4 (installed via the `radix-ui` umbrella) |

## Registry URLs confirmed working

```
https://magicui.design/r/registry.json          # 258 items, names only
https://magicui.design/r/magic-card.json       # $schema registry-item, files[].content = TSX
https://ui.shadcn.com/r/styles/new-york-v4/button.json
```

MagicUI items fetched and vendored: `magic-card`, `border-beam`, `dot-pattern`, `number-ticker`,
`shine-border`, `animated-circular-progress-bar`, `dock`, `animated-list`, `glare-hover`.
Rejected: `bento-grid` (pulls `@radix-ui/react-icons` + registry `Button`) — a Tailwind `grid` of
`MagicCard`s is equivalent. `button` is not a MagicUI item (404) — buttons come from shadcn.

MagicUI `dependencies` field, for reference: `magic-card`/`border-beam`/`number-ticker`/`dock`/
`animated-list`/`blur-fade` → `motion`; `bento-grid` → `@radix-ui/react-icons`;
`animate-theme-toggler` → `lucide-react`; `dot-pattern`/`shine-border`/`glare-hover`/
`animated-circular-progress-bar`/`file-tree` → none.

## Retrospective: why the fake shim shipped first

The original build had the requirement in writing and skipped it. Evidence, collected after the
fact with one grep pass:

```
$ grep -o -i "magic ui[^<.]\{0,90\}" ~/docs/branchlog-goal-tracker-plan.html
Magic UI as the default visual layer
Magic UI foundation
Magic UI is the default UI framework/layer
Magic UI as the default visual layer over shadcn/Radix and port the responsive shell

$ sed -n 8p designs/branchlog_design_system.md
BranchLog is a calm, precision-driven personal mastery workspace ... styled with **Magic UI**
(`magicui.design`) patterns: ... `Dot Pattern` canvases, `Magic Card` spotlight hovers,
`Border Beam` active highlights, `Bento Grid` analytics, `Animated Circular Progress` rings, and a
floating `Dock` switcher.
```

So: "Magic UI as the default UI framework/layer" was in the plan, and the design system named six
specific registry components. The implementation read those as *screenshots to imitate* and produced
`src/components/magic.tsx`:

```tsx
export function MagicCard({...}) { return <div className={clsx('magic-card', className)} {...props}/> }
export function CircularProgress({ value, label }) { /* conic-gradient div */ }
```

No spotlight, no beam physics, no ticker, no dock magnification — but the *names* matched, so every
review, grep, and import looked like adoption. That is the worst version of the mistake: it fails
silently and only surfaces when the user reads the plan again.

Two separable lessons:

1. **Read the plan docs for a named stack before picking an approach.** One `grep -il` over
   `README.md CHANGELOG.md designs/** docs/**/*plan*.html` at task start would have caught it.
2. **Name-matching shims are a smell, not a shortcut.** A local module exporting the library's
   component names is a lie in the import graph. If a component must be hand-written, give it a
   different name (`StatRing`, not `CircularProgress`) so nobody mistakes it for the library.

When the user calls this out, the response that works is short and factual: quote the plan lines,
state plainly that you imitated instead of installed, name the tell (`.magic-card` was a static div
with a border), give the guardrail, then do the real migration in the same turn. Do not
over-apologise or re-explain the reasoning; they already know.

## Bulk fetch loop (one execute_code call, not N terminal calls)

```python
from hermes_tools import terminal, write_file
import json
for name in ["magic-card","border-beam","dot-pattern","number-ticker","shine-border"]:
    r = terminal(f"curl -s -m 25 https://magicui.design/r/{name}.json -o /tmp/mui-{name}.json -w '%{{http_code}}'")
    if r["output"].strip() != "200":
        print("MISS", name); continue
    d = json.load(open(f"/tmp/mui-{name}.json"))
    for f in d["files"]:
        write_file(f"/tmp/mui/{name}.tsx", f["content"])
```

Then `sed -i '1{/^"use client"$/d}' src/components/magicui/*.tsx` and
`s/cn" from "cn"/cn" from "@\/lib\/utils"/` on the shadcn files.

## Token bridge used

The app's tokens lived on `:root` / `[data-theme=dark]` (`--surface --card --soft --line --text
--muted --primary --accent`). Bridged rather than replaced:

```css
@import 'tailwindcss';
@import 'tw-animate-css';
@import url('https://fonts.googleapis.com/css2?family=Instrument+Sans:...');

@theme inline {
  --color-background: var(--surface);
  --color-foreground: var(--text);
  --color-card: var(--card);
  --color-muted: var(--soft);
  --color-muted-foreground: var(--muted);
  --color-primary: var(--primary);
  --color-primary-foreground: #fff;
  --color-secondary: var(--soft);
  --color-accent: var(--accent);
  --color-border: var(--line);
  --color-ring: var(--primary);
  --font-sans: 'Instrument Sans', sans-serif;
  --font-display: 'Space Grotesk', sans-serif;
  --font-mono: 'Space Mono', monospace;
}
```

All `@import` lines must sit above `@theme` — reordering them (an easy accident when patching the
top of the file) is a real CSS-spec violation.

## MagicUI `cn`/class-name gotchas

Vendored files ship Tailwind v4 arbitrary-value syntax that looks broken but is valid:
`duration-(--transition-length)`, `border-(length:--border-beam-width)`,
`mask-[linear-gradient(...)]`, `mask-intersect`, `[mask-clip:padding-box,border-box]`,
`group-hover:dark:bg-neutral-800/10`. Do not "fix" these.

## Delegation prompt shape (Codex)

After toolchain + vendoring, hand Codex: repo root, the alias wiring, the `@theme inline` list, the
vendored file list ("do not rewrite unless a classname fix is needed"), "no new npm dependencies",
the a11y list (menu roles, dialog title/description, `aria-pressed`, focus-visible rings), the
component→MagicUI mapping (MagicCard for flow node / todo / metric / chart / coach panel;
BorderBeam for selected node + pending proposal; DotPattern for auth + canvas; NumberTicker for
metrics; AnimatedCircularProgressBar for Today, with an accessible `X/Y logged` label; Dock for
mobile nav; AnimatedList for log rows), "shrink styles.css, keep React Flow selectors", "rewrite
ui.test.tsx to assert roles not legacy classnames", and the definition of done
(`npx tsc --noEmit`, `npm test`, `npm run build`, do not commit).

## Verification probe worth re-running

```js
document.querySelectorAll('button,a[href]').forEach(el =>
  console.log(el.textContent.slice(0,20), getComputedStyle(el).cursor))
```

Tailwind preflight sets `button { cursor: pointer }`-less resets in v4? No — v4 preflight keeps
`cursor` default for buttons, so the base rule from `frontend-ui-state-debugging` must survive the
migration or the original "hover doesn't change the pointer" complaint silently returns.
