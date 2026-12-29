---
name: ui-component-registry-adoption
description: Adopt a Tailwind-based component registry (MagicUI, shadcn/ui, similar) into an existing React app whose UI is hand-written CSS — wire Tailwind/tokens first, vendor registry files without the interactive CLI, rewrite components, and verify. Also the skill to load when a plan or design doc names a UI framework, to prevent shipping hand-rolled lookalikes instead of the real library.
---

# UI Component Registry Adoption

Use when the user asks to "refactor all components to use <registry>" / "use MagicUI / shadcn
components" in an app whose UI today is hand-written CSS classes (`.button.primary`,
`.magic-card`, one big `styles.css`), or when adding registry components to a project that has no
Tailwind yet.

Also use it **before** writing any new UI for a product whose implementation plan, PRD, or design
system names a framework ("Magic UI as the default UI layer", "styled with shadcn", "Tailwind-based
design system"). The named framework is a requirement; imitating its screenshots in raw CSS is the
failure this skill exists to prevent.

This is a **migration**, not a cursor fix. Do not argue the registry is unnecessary — the user
asked for it. (The inverse case — cosmetic bug, no migration requested — is handled by
`frontend-ui-state-debugging`.)

## Non-negotiable: the registry means the registry

The failure that produces this whole skill is **building a lookalike instead of installing the
library**. It has already happened once on a shipped app: a plan said *"Magic UI as the default UI
framework/layer"*, the design doc said *styled with Magic UI patterns*, and the implementation
shipped `src/components/magic.tsx` — seven lines exporting a `.magic-card` div and a CSS-gradient
`CircularProgress`. Every screenshot matched. Nothing was Magic UI. The user's follow-up was the
predictable one: *"why didn't you use Magic UI since the beginning? I even specified clearly in the
implementation plan."*

Rules that follow:

- **Step 0 — read the plan/design docs for a named stack before choosing any styling approach.**
  `grep -il 'magic ui\|magicui\|shadcn\|tailwind' README.md CHANGELOG.md designs/** docs/**` and the
  implementation plan. A framework named anywhere in the plan is a requirement, not a mood board.
- **"Patterns", "-inspired", "visual language", "default visual layer", "styled with X" all mean
  install X.** There is no reading of a design doc that licenses re-implementing the named library's
  component names in raw CSS. If you catch yourself writing a component called `MagicCard` /
  `BorderBeam` / `DotPattern` / `BentoGrid` by hand, stop — you are in the failure mode.
- **A shim that shares the library's component names is the tell.** `magic.tsx` exporting fake
  `MagicCard`/`BentoGrid`/`CircularProgress` is worse than no abstraction at all: it makes imports
  and greps look adopted while the behaviour (spotlight, beam, ticker) is absent.
- **If it genuinely can't be installed** (offline, license, bundle budget), say so *before* building
  a substitute and get agreement. Never silently downgrade and report the work as adopting the stack.
- When you discover you did this, say it plainly in one short paragraph: what the plan said, what
  you did, why it was wrong. No multi-paragraph apology, no re-litigating — then migrate for real in
  the same turn.

## Order of work

0. **Grep the plan and design docs for a named stack before choosing an approach.** The framework
   named there decides this task's shape; a five-second `grep -il` beats discovering it after the
   user asks why you didn't use it.
1. **Inventory before touching anything.** Count real components (`find src -name '*.tsx' | xargs wc -l`).
   In minified single-line repos, `wc -l` badly understates size — check `file_size` too.
2. **Fetch registry items as JSON over plain HTTP.** Never run `shadcn init` / interactive
   `npx shadcn@latest add` from an agent shell: it prompts in a non-TTY and wants to rewrite your
   `styles.css`, `tsconfig`, and `vite.config` on its own terms.
3. **Wire the toolchain** (Tailwind v4 + `@` alias) yourself, commit-worthy small diffs.
4. **Bridge tokens** so the existing palette and `[data-theme=dark]` keep working.
5. **Vendor registry files**, strip `"use client"`, fix registry-only imports (`cn` from `"cn"`,
   `radix-ui` umbrella package).
6. **Rewrite components** with the primitives; delete the old fake shims.
7. **Update tests that assert legacy class names**, then typecheck + test + build + browser proof.

## Registry endpoints that work without a CLI

- MagicUI index (all item names): `https://magicui.design/r/registry.json`
- MagicUI item: `https://magicui.design/r/<name>.json` → `files[].content` is the raw TSX
- shadcn item: `https://ui.shadcn.com/r/styles/new-york-v4/<name>.json`
  (contents import `cn` from `"cn"` and `Slot` from `"radix-ui"` — rewrite to `@/lib/utils` and
  install the `radix-ui` umbrella package)

Both 404 for demos-only names; check the index first. Fetch many items in one `execute_code` loop
and `write_file` each `files[].content` — far cheaper than one terminal call per component.

## Toolchain wiring (Vite + React + TS)

- `npm i tailwindcss@4 @tailwindcss/vite@4 motion tw-animate-css class-variance-authority tailwind-merge radix-ui`
- `vite.config.ts`: `plugins: [react(), tailwindcss()]`, `resolve.alias['@'] = '/src'`
- `tsconfig.json`: `baseUrl: "."`, `paths: { "@/*": ["./src/*"] }`
- `vitest.config.ts`: same alias via `fileURLToPath(new URL('./src', import.meta.url))` — tests that
  import a component which imports `@/lib/utils` fail without it
- `styles.css` first lines: `@import 'tailwindcss'; @import 'tw-animate-css';` (all `@import`s must
  precede other rules — CSS spec, and Lightning CSS will drop/misplace them otherwise)

## Token bridge — do not rewrite the palette

Registry components speak shadcn semantic tokens (`bg-background`, `text-muted-foreground`,
`border-border`, `bg-primary`). Map them onto the app's existing CSS variables with one
`@theme inline` block instead of replacing the design tokens:

```css
@theme inline {
  --color-background: var(--surface);
  --color-foreground: var(--text);
  --color-card: var(--card);
  --color-muted: var(--soft);
  --color-muted-foreground: var(--muted);
  --color-primary: var(--primary);
  --color-accent: var(--accent);
  --color-border: var(--line);
  --font-sans: 'Instrument Sans', sans-serif;
}
```

`@theme inline` (not plain `@theme`) matters: it keeps the var reference live so a runtime
`[data-theme=dark]` block on `<html>` recolors everything without a rebuild.

### Token bridging is not enough — strip the registry's own `dark:` classes

Registry files ship `text-black ... dark:text-white` (MagicUI `NumberTicker` is the canonical
case). Those `dark:` variants compile to `@media (prefers-color-scheme: dark)` — the **OS**
setting — while the app's theme is a `[data-theme=dark]` attribute. A phone in OS dark mode running
the app in light theme gets white text on the white card: the value *is* in the DOM and in
`aria-label`, it just renders invisible. Users report this as "the number is gone" and a vision pass
on the screenshot agrees, because there is genuinely nothing to see.

After vendoring, `grep -rno 'dark:[a-z:-]*' src/components` and resolve each:
- `NumberTicker`: drop `text-black dark:text-white` entirely; let the call site's `className` pass
  `text-foreground` so it follows the app theme.
- `Dock`: `dark:bg-black` → `bg-card` / `bg-background`.
- `MagicCard`: `dark:mix-blend-screen` → keep only if intended in both themes.

If the project genuinely wants OS-following dark mode, the fix is the opposite one — resolve
`[data-theme]` from `prefers-color-scheme` — but never leave two independent dark-mode mechanisms
live on one app. Regression assert:
`expect(el.querySelector('[class*="dark:"]')).not.toBeInTheDocument()`.

## Vendoring rules

- Strip the leading `"use client"` line from every registry file (Next.js-ism; harmless but noise in Vite).
- `src/components/magicui/*` = animated components; `src/components/ui/*` = shadcn primitives.
- Skip registry items whose deps you don't want (`bento-grid` pulls `@radix-ui/react-icons` and a
  registry `Button`). A hand-written `grid` + `MagicCard` keeps the same look with fewer deps.
- Prefer one `@theme` font/shadow set over importing each component's demo palette.

## Component rewrite

- Delete any pre-existing local shim that *imitates* the library (e.g. `src/components/magic.tsx`
  exporting fake `MagicCard`/`BentoGrid`/`CircularProgress`). That shim is what makes the app
  "look like Magic UI" without being it; it must go or the migration is cosmetic.
- Keep Radix behavior: `role=menu/menuitem`, dialog title/description, `aria-pressed` on segmented
  toggles, `focus-visible` rings. Swapping styling must not swap accessibility semantics.
- Shrink `styles.css` in the same pass: delete class rules nothing references any more; keep
  design tokens, third-party layout selectors (React Flow's `.react-flow__*`, `.flow-node`), and
  print/a11y helpers.
- Delegating the bulk rewrite to Codex works well once the toolchain is wired — hand it the alias,
  token-bridge, vendored-file list, "no new npm deps", the keep-a11y list, and an explicit
  definition of done (`tsc --noEmit`, `npm test`, `npm run build`, no commit).

## Verification

- `npx tsc --noEmit`, `npm test`, `npm run build` all pass; the build emits a Tailwind CSS asset.
- **A green build does not mean the layout is right.** Registry components wrap `children` in their
  own `<div>` (see Pitfalls), so a card can pass every test and render collapsed. Screenshot the most
  complex composite (the flow node / detail card, not the page shell) and read the geometry with DOM
  probes before declaring the migration done.
- Trust DOM + pixels over a vision model's prose. Vision reviews of these screens reported a
  *missing dialog scrim* (twice) and a *stray blue pill* that did not exist — the scrim computed to
  `oklab(0 0 0 / 0.5)` and the "pill" was a 17px-wide Space Mono `0` glyph.
  - Backdrop/scrim check: `getComputedStyle(overlay).backgroundColor` plus a pixel sample.
  - "Stray element" check: `document.elementsFromPoint(x, y)` and read its `className` / `textContent`.
  - Only patch after a probe confirms the defect; otherwise you "fix" a non-bug and chase react-flow
    or font metrics for an hour.
- Live page: `document.querySelectorAll('button')` cursor probe still reports `pointer` (the
  Tailwind preflight reset re-introduces the missing-cursor defect if no base rule survives).
- Dark mode and the 800px/420px breakpoints still look right — token bridging is the usual place
  this migration silently breaks.
- Functional smoke test through the real UI, then clean up: create and delete a record, log and undo
  a value, and confirm the API's own list endpoint returns the original state afterwards.

## Pitfalls

- **`MagicCard` (and most registry wrappers) render `<div className="relative z-40">{children}</div>`**
  inside their own structure. Any layout rule you put on the `MagicCard` className that targets the
  *container* — `display:grid`, `gap`, `padding` — either goes to the wrong box or is swallowed by
  the inner wrapper's `z-40` div. Symptom: badge, title, and description collapse onto one line and
  the description overflows the card border. Fix: keep layout-agnostic rules (`width`, `border`,
  `ring`) on `MagicCard` and put the real layout on an explicit child
  (`<div className="flex flex-col gap-1.5 p-3.5">`). Same applies to `overflow-hidden` baked into the
  wrapper clipping `BorderBeam`/handles — pass `overflow-visible` through.
- `for p in ...; do npm view "$p" version; done` in the terminal tool can be rejected as a
  "long-lived server" command. Query `https://registry.npmjs.org/<pkg>/latest` with curl instead.
- Registry JSON's `dependencies` field is authoritative: `motion` items import from `motion/react`,
  not `framer-motion`.
- Don't leave the old and new styling systems on the same element; mixed `.button` + Tailwind
  utilities resolves by CSS order and produces "some buttons fixed, some not".
- Tests asserting `.circular-ring` / `.magic-card` class names break the moment you delete the
  legacy CSS — rewrite them to assert accessible roles and text.
- A delegated rewrite can *drop* a shim file the rest of the tree still imports, or delete a legacy
  class and re-add a near-equivalent Tailwind rule: always `grep` for the deleted symbol names and
  re-run the full suite yourself rather than trusting the delegate's "all checks pass" summary.

See `references/magicui-shadcn-vite-adoption.md` for the exact registry URLs, package set, the
retrospective on how a fake `magic.tsx` shim shipped despite the plan naming Magic UI (and the grep
that proves it), and the session-specific findings behind these rules, and
`references/browser-verification-of-registry-migration.md` for the post-migration browser/DOM
verification loop (scrim probe, `elementsFromPoint` for phantom defects, functional smoke test +
data cleanup, delegated-work review checklist).
