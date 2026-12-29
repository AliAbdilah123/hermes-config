---
name: frontend-ui-state-debugging
description: Diagnose React UI controls that appear inert, controlled/uncontrolled overlay state drift, missing interactive affordances (pointer cursor, hover states), and generic page failures caused by multiple concurrent queries.
---

# Frontend UI State Debugging

Use when a React UI button appears not to work, a modal/drawer does not open or hydrate, or a page backed by several requests collapses into a generic error.

## Core rule

Trace the complete state and data path before editing. An inert control is often a cross-component state-contract bug; a generic page error is not evidence that the renderer itself is broken.

## Workflow

1. Reproduce the exact interaction and inspect console/network evidence.
2. Trace event handler → parent state → child props → overlay open state or rendered branch.
3. For data pages, enumerate every query enabled for the current role and identify the exact failed endpoint/status/body.
4. Find a working controlled component or query aggregate in the same codebase.
5. Write one focused regression test before the fix.
6. Make the smallest root-boundary correction.
7. Verify open/close/reopen, hydration, save persistence, retry, role variants, and reload.

## Controlled overlay checks

- Conditional mounting does not imply that a Radix/shadcn dialog is open.
- A parent-driven edit flow should normally own `open` and clear the selected record on close.
- A component that supports trigger-based creation and parent-driven editing may support both controlled props and an internal uncontrolled fallback; do not create two separate forms.
- Test editing two different records sequentially so stale hydration is caught.

See `references/controlled-dialog-and-aggregate-query-failures.md` for concrete patterns.

## Responsive sidebar and drawer checks

- If the event handler changes state and `aria-expanded`, inspect the narrow-viewport CSS before changing React state ownership.
- Trace grid track width, clipping, overflow, pointer events, positioning, width, and z-index together; a rail can be logically open but visually zero-width and inert.
- Compare selector specificity. A plausible media-query override can exist and pass a source-text test while losing the cascade to a more specific base selector.
- In browser verification, click the **visible opener**, not an off-screen collapse control that remains in the hidden rail DOM.
- For production CSS changes, rebuild before restart and verify computed style plus bounding-box geometry at a mobile viewport; source assertions alone are insufficient.

See `references/responsive-sidebar-overlay-verification.md` for the compact diagnosis, overlay contract, and verification ladder.

## Accessibility and derived-state checks

Two silent classes with the same root: a boolean gets reused for two different questions.

- **Derived guidance that lies.** A control disabled by `missingPrereq || busy` must not derive its
  helper text from that same predicate — while saving it will claim the user forgot a selection they
  already made. Compute the missing-prerequisite list for the message and the disable flag
  separately, derive the sentence from the list, and only set `aria-describedby` while the hint is
  rendered.
- **Unset vs zero.** A stored `0`/`null` target is "not configured", not "configured at zero".
  Require finite and strictly positive before rendering progress, and test the explicit stored `0`.
- **Accessible values that vanish.** `role="img"` makes descendants presentational, and
  `visibility: hidden` label-thinning drops text from the accessibility tree. Use
  `role="list"`/`listitem` with a per-item `aria-label`, mark bars `aria-hidden`, and assert
  `toHaveAccessibleName` — `toHaveTextContent` passes on invisibly hidden text.

See `references/accessibility-and-derived-state-verification.md` for the predicates, CSS traps, and the assertion checklist.

## Dense-axis chart containment

A flex row of `N` centred `<small>` labels will not shrink below its longest label, so a 30-day
chart pushes past its card even at 100% zoom. Fix with four CSS rules — scroll wrapper with
`overflow-x: auto`, a `min-width` floor plus tight gap, `min-width: 0` on each column so flex can
actually shrink, and `white-space: nowrap` plus right padding so the final centred label is not
clipped at the scroll end. Verify with bounding-box geometry at 1440/1024/390 px and with the strip
scrolled fully right; a screenshot at one breakpoint hides the next one's regression.

See `references/responsive-dense-chart-containment.md` for the CSS, the geometry probe, and the
`min-width` iteration trap.

## Aggregate-query checks

- Derive loading, error selection, and retry from the same role-aware set of enabled queries.
- Do not omit dependencies from Retry.
- Do not call privileged endpoints for ordinary users merely to simplify aggregation.
- Surface enough request-specific evidence to locate the failing dependency; do not guess a server fix from “Something went wrong.”

## Verification

- Focused interaction/regression test passes.
- Full typecheck/build and relevant tests pass.
- Browser interaction works without relevant console errors.
- Network evidence confirms the intended request and successful response.
- Saved changes persist after reload.

### Browser probe scripts

Keep throwaway Playwright/Chromium probes **inside the project root** (create, run, delete) when they
`import` playwright. Node resolves `playwright-core` from the script's own location, so a probe
written to `/tmp` fails with `ERR_MODULE_NOT_FOUND` even though the package is installed and cwd is
correct. A **dependency-free CDP driver** does not have that constraint — see below. The third
escape hatch, when the project has no playwright of its own: import it by **absolute path** from any
sibling project that does (`import { chromium } from '/home/<user>/projects/<other>/node_modules/playwright/index.mjs'`)
and pass `executablePath` from `~/.cache/ms-playwright/chromium-*/chrome-linux/chrome`. That keeps the
probe disposable in `/tmp` with zero installs.

After a frontend deploy, a service worker or CDN edge can keep serving the previous chunk. Confirm
the public asset listed in the deployed `index.html` actually contains one of your new UI strings
before trusting a browser run — otherwise the probe exercises old code and reports a false "fix not
applied". Adding a `?v=<date>` query to the CSS/JS `href` in `index.html` is the cheapest fix when
the HTML itself is not cached; the HTML must change for the new URL to be requested.

### Live DOM probes beat screenshots for defect detection

A headless screenshot plus a vision pass is good for *aesthetics* ("does this look like the
design") and **unreliable for functional defects**. In one session the vision review confidently
described a nonexistent "gray diagonal overlay" and proposed a wrong root cause, while the real
bugs — a button collapsed to a 26px empty pill and a nav item clipped 21px offscreen — fell out of
one pass of computed-style geometry. Only chase a screenshot-visible artifact after a DOM probe
corroborates it; treat vision output as a hypothesis, not a finding.

Run `scripts/cdp-probe.mjs` — dependency-free CDP driver: Node ≥ 22 global `WebSocket`, no
`node_modules`, runs fine from `/tmp`. It prints `docScrollW`, `horizontalOverflow`, console
errors, and bounding boxes/computed styles for named selectors at a given viewport. Edit the
`probes` expression per task — e.g. `el.disabled === true`, `nav.right <= innerWidth`,
`getComputedStyle(btn).backgroundImage`. Assert numbers, not adjectives.

Extend the same driver for interaction E2E: click a row and assert the detail pane populates, walk
every tab, toggle theme, and stub `window.fetch` to capture the exact URL a button issues — that is
how you prove a "Dispatch" button hits `/dispatch` and not `/triage`.

### Disabled accent buttons still look enabled

`button:disabled { opacity: .6 }` does not neutralize a `.primary` gradient — the control keeps its
saturated accent fill and reads as the most clickable thing on screen. Add
`.primary:disabled { background: var(--panel); color: var(--muted); border-color: var(--line); opacity: 1 }`.
Gate detail-pane footer actions on real selection state (`disabled = !selected`), not just on
whether the handler would no-op, and assert both the `disabled` property and the computed style.

## Single-choice controls with multiple pressed options

When several options in a supposedly single-choice group appear pressed, inspect the persisted option values before changing React or CSS. A predicate such as `selected === level.value` correctly highlights every label when duplicate values were saved.

**Decide the product contract before fixing — duplicates are not automatically a data bug:**

- *Unique values* (ordered ranks): repair the data, enforce uniqueness at the shared save boundary, preserve valid custom scoring, verify exactly one `aria-pressed=true` in the public DOM.
- *Duplicates allowed* (labels are the identity, numbers are points): **delete** the normalizer, key selection by array **index**, add an explicit `isDefault` marker (a value-equality radio checks every duplicate), fix duplicate React keys, and encode the index into record notes only when that group actually has duplicates. Keep the stored numeric `value` in payloads.

A later session on the same product reversed this after the user asked for shared point values. Treat "normalize duplicates" and "allow duplicates" as opposite contracts, not as a bug and its fix.

See `references/duplicate-ordinal-option-values.md` for both contracts, the index-identity fix, the note encoding, and the regression checks.

## A "wrong total" may be two adjacent widgets

A user reporting a bad ratio in a header (`56/16`, `129/7`) has usually already read the
screen correctly — but may be reading two widgets as one fraction. A circular gauge
rendering its bare **percent** immediately left of a `logged/required` counter produces
exactly that.

Before touching arithmetic:

1. Compute the ratio from real data first (query the store, or call the authenticated
   endpoint directly). If the denominator alone is already correct, the formula is fine.
2. Enumerate every number rendered in that header. An unlabelled integer beside a fraction
   is a labelling defect, not a math defect.
3. Fix presentation: give the gauge an explicit suffix (`56%`), not a tooltip.

Querying an authenticated endpoint without the browser is worth the setup — mint a
throwaway session row, curl it, delete it:

```sql
-- hash = hex sha256 of a throwaway token; remove the row immediately afterwards
INSERT OR REPLACE INTO sessions (token_hash,user_id,expires_at,created_at)
SELECT '<hash>', id, '<now+10min ISO>', '<now ISO>' FROM users WHERE email='<owner>';
```

```bash
curl -sS -H 'Cookie: <cookie_name>=<token>' 'http://127.0.0.1:<port>/api/…'
```

Read the cookie name from server source — guessing it returns a silent `401` that looks
like an auth bug. Also confirm the *served* bundle contains the new code before concluding
a fix failed: compare `dist/index.html`'s asset hash against the public `index.html`.

Related trap: keep per-todo capping in the aggregate, not in stored logs. Over-logging
(`5` logs against `3` required) may legitimately exist in data; only the header total
should saturate at the requirement.

## Day-based pages must use the client's day

When a user in UTC+8 says "it should already be Monday" while the app still shows Sunday,
the stored tenant timezone is not the fix. Compute "today" from the browser's IANA zone,
send it with the request, validate it server-side, fall back to the project zone when it is
missing or invalid, and keep an explicitly selected date winning over both. Thread the one
resolved zone through every date-derived path in that request — live-day flag, local clock
for priority ranges, due-date evaluation, and same-day auto-logging — or the scheduler will
keep writing rows into the previous day.

See `references/client-local-day-contracts.md` for the client/server shape and the
regression checks.

## Pressed-state controls that work but look inert

When a criterion, segmented option, filter pill, or toggle updates `aria-pressed` but appears impossible to select:

1. Inspect the live element after clicking. If `aria-pressed="true"` changes and no request should occur until a separate submit action, state handling is working; the missing contract is visual feedback.
2. Check whether a refactor retained state selectors such as `aria-pressed:border-primary`, `aria-pressed:bg-primary/10`, and `aria-pressed:text-primary`. A generic outline button does not automatically style `aria-pressed`.
3. Write the regression test before the fix: click the option, assert `aria-pressed="true"`, assert selected-state classes or computed styles are present, and assert no API call occurred prematurely.
4. After deployment, verify both computed selected styling and the later submit request. Do not mistake “no network request on selection” for failure when selection is intentionally local.

This commonly appears after simplifying card markup: behavior tests that assert only `aria-pressed` pass while users see no change. Treat visible state as part of the interaction contract.

## Missing interactive affordances (cursor, hover)

"Clicking works but the pointer never changes" is almost never a per-component bug — it means the
stylesheet has **no base cursor rule** and only a few selectors (`.text-button`, `.select-trigger`,
menu items) happened to declare `cursor: pointer`. Browsers default `<button>` to `cursor: default`,
so every `.button`/`.icon-button`/`.segmented` control silently looks non-interactive.

Probe before editing: iterate `document.querySelectorAll('button,a[href],[role=button]')` and print
`tagName + getComputedStyle(el).cursor`. Unstyled buttons report `"default"` — that is the finding.

Fix is one base rule near the reset, not per-component CSS:

```css
button:not(:disabled),[role=button]:not([aria-disabled=true]),a[href]{cursor:pointer}
```

Keeping `:disabled` out matches `button:disabled { cursor: default }` expectations and avoids the
"pointer on a dead control" variant of the same complaint. Same probe re-run should show `pointer`
on live buttons and `default` on a `disabled` one.

Migrating to Tailwind does not fix this for you — v4 preflight leaves `<button>` on
`cursor: default`, so keep (or re-add) the base rule as part of the migration and re-run the probe
after the rewrite. See `ui-component-registry-adoption`.

Do not reach for a component library because a repo *looks* like shadcn/Magic UI. Check
`package.json` first: a single hand-written `styles.css` with `.button.primary` classes is plain
CSS, and the fix is one line — installing shadcn/Magic UI to change a cursor would be a large
regression for a cosmetic defect.

That is a rule about **cosmetic bug reports**, not about explicit migration requests. When the same
user later asks "why don't you use Magic UI for buttons?" or "refactor all components to use
<registry>", that is a separate, larger task: follow `ui-component-registry-adoption` (Tailwind
wiring, token bridge, vendored registry files, component rewrite) rather than repeating the
"one-line CSS fix" answer.

See `references/interaction-affordance-audit.md` for the probe, the rule, and the answer to
"why not Magic UI".

## A "missing" value that is actually invisible

"The number disappeared" / "the gauge shows nothing" is a **contrast** bug far more often than a
render bug. The tell: the surrounding punctuation still renders (`/16 logged` visible, numerator
blank). One element of a text run vanished — they do not share a colour rule, so look for the colour
class that only one of them carries.

Probe before editing (a screenshot alone will not distinguish absent from invisible, and a vision
pass will confidently agree the value is missing):

```js
const n = document.querySelector('[role=progressbar]')?.querySelector('span[aria-hidden]').firstElementChild;
JSON.stringify({ text: n.textContent, color: getComputedStyle(n).color,
                 bg: getComputedStyle(n.closest('[role=progressbar]')).backgroundColor, html: n.outerHTML });
```

If `textContent` has the value and `color` ≈ the card background, it rendered — you are looking for
the colour source. Most common source in a Tailwind/registry app: a vendored component hardcoding
`dark:text-white`, where `dark:` compiles to `@media (prefers-color-scheme: dark)` = **OS theme**,
while the app's own theme is a `[data-theme]` attribute. OS dark + app light = white on white.
Reproduce it deterministically instead of guessing from the user's phone settings — Playwright
`newContext({ colorScheme: 'dark' })` while the app stays light reproduces it every time:

```js
// before: color rgb(255,255,255) on rgb(255,255,255)  → invisible
// after fix: color rgb(24,24,27) on rgb(255,255,255)   → visible in BOTH schemes
```

Fix belongs in the component, not the call site: delete `text-black dark:text-white`, let
`className` from the call site supply `text-foreground`. Assert the class is gone, not the pixel
colour, so the test survives a palette change:
`expect(el.querySelector('[class*="dark:"]')).not.toBeInTheDocument()`.
See `ui-component-registry-adoption` → "Token bridging is not enough".

Same family, other members: text clipped by `overflow:hidden` + fixed height (probe
`scrollHeight > clientHeight`), and `opacity: 0` from an animation that never fired (probe
`getComputedStyle(el).opacity` after settling).

See `references/invisible-value-and-host-verification.md` for the full probe transcript, the
OS-vs-app theme matrix, the throwaway-session SQL, and the host-mismatch checklist.

## The reported URL may not be the URL serving the app

Before debugging a visual bug reported from a screenshot, confirm the host in the browser bar is
actually the app. This session's screenshot showed `guide.ahsanworks.com` while the deployed app
lived at `dev-goal-guide.ahsanworks.com`; the reported host 404'd on every path (falling through to
the nginx default server) and cost several detours into DNS.

- `grep -rn '<host>' /etc/nginx/projects/` — is there a vhost for it at all?
- `curl -s -o /dev/null -w '%{http_code}' https://<host>/` and one deep route + one asset.
- Read the `<script src>` hash from the *reported* host's `index.html` and compare with
  `dist/index.html`. Different hash or 404 = you are not looking at the deployed build.
- Fix the bug on the host that is actually deployed, then tell the user the bookmark is stale in the
  same reply. Do not silently re-point DNS or add a vhost to make the screenshot's URL work unless
  they ask.

## Pitfalls

- Adding `setOpen(true)` in an unrelated child instead of correcting ownership.
- Mounting an edit dialog with private `open=false` and no trigger.
- Duplicating create and edit forms to avoid state control.
- Retrying only a subset of page dependencies.
- Masking a failed endpoint with optional chaining or fallback empty arrays.
