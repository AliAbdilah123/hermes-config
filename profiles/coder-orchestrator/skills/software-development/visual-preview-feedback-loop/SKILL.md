---
name: visual-preview-feedback-loop
description: Deliver and revise visual web changes through exact-route previews, target disambiguation, responsive browser proof, approval, and production promotion.
version: 1.0.0
license: MIT
metadata:
  hermes:
    tags: [frontend, visual-qa, preview, responsive, deployment]
---

# Visual Preview Feedback Loop

Use for visual web changes that are reviewed in an isolated preview before production deployment, especially CSS and responsive changes across discovery, detail, checkout, or other route-specific surfaces.

## Workflow

1. **Name the target precisely.** Record the environment (preview or production), exact route, state/auth requirements, and viewport. Similar pages are not interchangeable. Treat a full detail page, board modal/inspector, drawer, timeline, and conversation view as separate products until code tracing proves they share the relevant renderer. Name each surface and its purpose before proposing edits.
2. **Trace route to renderer.** Follow the reported URL through pathname/query parsing to the mounted component and exact content renderer. Evidence from a sibling surface is not evidence for the target. Keep separate navigation, layout, and responsibilities as explicit invariants in the plan and regression tests.
3. **Make the smallest source change.** Inspect the route component and applicable breakpoint rules. For responsive changes, preserve desktop behavior unless requested otherwise.
4. **Verify mechanically.** Assert both the requested rule and removal of superseded styling. For a reverted effect, search for and remove its keyframes, selectors, reduced-motion override, and residual background declarations—not just the visible animation declaration.
5. **Build for the actual preview mount.** Previews are published on their own subdomain (`dev-<app>-<slug>.<domain>`), so build with `VITE_BASE=/` — the retired in-app `/previews/<slug>/` convention forces asset rewriting plus a router basename and leaks the deploy path into user-facing URLs. After the build, inspect `dist/index.html` and require every entry script, module preload, and stylesheet URL to be root-relative (`/assets/...`); a successful build with production-prefixed asset URLs will publish a blank or mixed-version page. Publish from the package's real output directory, and let a failed copy stop the deployment command—never print or report a success marker after `rsync`/copy failure. If the host still serves previews as an app path, migrate it per `references/preview-path-to-subdomain-migration.md` rather than copying an existing `/previews/<slug>/` block.
6. **Render exact public routes.** Exercise each changed route at the relevant viewport. A preview root, HTTP 200, source assertion, or build does not prove a detail route. Before browser QA, fetch the public HTML, extract its entry JS/CSS URLs, and require those exact assets to return 200 with JavaScript/CSS MIME types from the preview namespace—not from production.
7. **Share deep links.** Give reviewers direct URLs to every changed surface, with a cache-busting query when useful. State plainly that production is unchanged and approval is pending.
8. **Disambiguate “still unchanged.”** Before editing again, determine whether the reviewer opened production or preview. Compare the viewed URL/environment and served asset. Do not guess or stack another CSS change.
9. **Revise the same preview.** Keep follow-ups in the existing clean feature worktree and preview. Interpret short corrections literally; when the user narrows the request (for example, “just remove the background”), remove the unrequested effect rather than replacing it with another design.
10. **Promote only after explicit approval.** Fetch the latest production branch, integrate both independently approved visual changes when requested, rebuild once from the clean integration commit, push, deploy, and render the exact live routes/viewports.
11. **Clean previews last.** Remove explicit preview routes and assets only after live verification. Remember that a production SPA fallback may still return HTTP 200 for the old preview URL; prove the explicit mount and directory are gone.

## Priority columns inside drag-and-drop lists

When a visual request divides one status section into priority columns, preserve the status section’s existing droppable identity unless moving between priorities is intended to mutate data. Partition only at render time (for example, high versus all other priorities), keep each draggable’s index tied to its position in the original unpartitioned status list, and use a responsive one-column/mobile, two-column/desktop grid. Mechanically assert the labels, partition rule, responsive grid, and absence of new priority-specific droppable IDs; then exercise drag behavior because a compiling layout can still mis-map visual and source indices.

## Evidence boundaries

- **Source/build proof:** implementation compiles and intended selectors/components changed.
- **Preview proof:** exact public preview route visibly shows the requested state.
- **Production proof:** exact live route visibly shows it after the approved deployment.
- Never promote one boundary into another. If authentication or data blocks rendering, say visual verification is pending.
- **Absence checks require positive page identity.** Before accepting that removed content is absent, prove the browser reached the intended authenticated/data-backed screen using a stable element that must remain (for example the page heading plus a known toolbar control), record the final URL, and reject login pages, error shells, redirects, or empty DOMs. A check such as `grep -q removed-text || PASS` is not E2E evidence by itself because every wrong page also lacks the removed text.
- Treat screenshot creation as a required assertion when claiming visual verification: check the browser process exit code and require a non-empty image before reporting success. Do not allow a successful DOM check earlier in a shell chain to mask a later screenshot failure.

## Visual assertions

### Long text in responsive detail layouts

For note/article detail pages, treat long unbroken URLs and tokens as a two-part layout problem. Apply `overflow-wrap: anywhere` to rendered headings and rich-text content, and set `min-width: 0` on the text-bearing flex/grid child so it is allowed to shrink. Either rule alone can leave horizontal overflow: wrapping cannot help when the flex item retains its min-content width, while shrinkability does not create break opportunities inside an unbroken token. Prefer these native CSS rules over JavaScript text mutation or inserted soft-break characters.

Verify the emitted production CSS contains both rules, then exercise the exact data-backed detail route at the reported mobile width. Measure `document.documentElement.scrollWidth <= document.documentElement.clientWidth` and confirm the heading/body bounding boxes remain within the viewport. A public HTML/CSS 200 response proves deployment only; if authentication or browser rendering blocks the exact detail page, report visual E2E as pending rather than calling the production fix fully verified.

### Dense mobile command headers

When a desktop top bar contains a breadcrumb, board/workspace controls, notification actions, and an account avatar, do not let wrapping flexbox choose their mobile placement implicitly. Preserve DOM order and use a two-column mobile grid: `minmax(0, 1fr) auto` for breadcrumb + global actions, then place the board/workspace control group across `grid-column: 1 / -1`. Inside that full-width row, keep the selector flexible and action buttons fixed-width. This avoids notification/avatar controls overlapping the selector chevron or create button even when each component is individually responsive.

Verify at the reported narrow viewport that selector and adjacent controls have non-overlapping bounding rectangles, every control retains at least a 44px touch target, global actions align with the breadcrumb, the full-width row stays inside the shared gutter, and desktop remains unchanged. Use an authenticated public render when the header exists only after login; if authentication is unavailable, report the visual gate as pending rather than promoting a login screenshot to UI proof.

For heading emphasis removal, verify the real rendered heading has a single inherited/plain text color; do not merely search for one removed `<em>` because CSS descendant selectors or alternate components may still color text.

For mobile hero simplification, verify at the breakpoint that the carousel is absent, inherited hero imagery/decorative pseudo-elements are disabled, **and its grid track, min-height, aspect-ratio, margins, and reserved whitespace collapse too**. A hidden child with a surviving desktop hero row is a failed mobile simplification. Confirm discovery/content begins promptly after the hero copy, desktop behavior remains intact, and reduced-motion rules do not leave obsolete effect code behind.

### Screenshot critique pass

Before declaring a visual preview ready, capture fresh screenshots from the **exact public URL** at the requested desktop and mobile widths and inspect the pixels, not only DOM assertions.

**Authenticated mobile screens are the common case and the bundled probe cannot do them.** `scripts/cdp-dom-probe.mjs` is anonymous and returns no image. For any route behind a session use `scripts/cdp-auth-mobile-probe.mjs`: it injects a session cookie, applies real `Emulation.setDeviceMetricsOverride({ mobile: true })`, writes a PNG, and reports `scrollWidth` vs `clientWidth`, per-element bleed, and every tap target under 44 px. Get the cookie over plain HTTP, no browser needed:

```
curl -c /tmp/jar -H 'Content-Type: application/json' \
  -d '{"email":"e2e'$(date +%s)'@example.com","password":"password 123"}' $BASE/api/auth/register
COOKIE=$(awk '$6=="gg_session"{print $6"="$7}' /tmp/jar | tail -1)
node scripts/cdp-auth-mobile-probe.mjs "$BASE/today?v=1" 390 844 /tmp/m.png "$COOKIE"
```

Registering a throwaway account through the public API is usually the fastest way to a data-backed authenticated screen; seed the rows you need with the same cookie jar so the screenshot shows a realistic list instead of an empty state, and label the account as a test account in the report.

**Never fake a mobile viewport with a CSS-narrowed `<iframe>`.** An iframe pinned to `375px` does report `innerWidth: 375` and its `contentDocument` measurements are valid, but the outer page is still desktop-width, so the screenshot renders the desktop layout at desktop scale and any vision review of it describes the wrong screen — in practice it reports desktop-only chrome and "clipped" panels that do not exist on the device. Iframe-plus-`contentDocument` is fine as a fast geometry check; for *pixels*, use device-metrics emulation or a real phone.

**Attribute findings before fixing.** A vision pass on a correct mobile shot still mixes new defects, pre-existing ones from untouched components, and inventions. Map each finding to the component that owns it; fix what the task covers and name the leftovers explicitly as pre-existing rather than silently absorbing them into the change.

**Screenshots are advisory; measurements decide.** A vision model routinely invents elements that are not on the page, misreads a state as "still enabled", and misses real clipping. When a screenshot review contradicts what you believe the DOM does, settle it with measurement before editing CSS — `scripts/cdp-dom-probe.mjs` is a dependency-free CDP probe (Chromium + Node 22, no playwright/puppeteer install):

```
node scripts/cdp-dom-probe.mjs https://host/route 375 812 '#dispatch-item' 'nav'
```

It returns `scrollWidth > clientWidth`, the bounding box of every element bleeding past the viewport, and per-selector box/computed-style/`disabled`/`aria-disabled` values, exiting non-zero on overflow or console error. This is how you confirm or dismiss findings like "the nav item is clipped at 375px" or "this primary button still looks enabled" in one call instead of a screenshot round-trip.

When the two disagree on *appearance*, measurement wins for geometry and state; the screenshot still wins for aesthetics and for effects no computed style captures. Fix real defects, then re-measure and re-screenshot — a fix for a small control can re-flow the header and create a new overlap that the earlier screenshot never showed.

### Killing a mobile layout bug without guessing

A clipped nav item, an empty-label pill, or a stray overlay band at 375px is a
**flexbox/grid sizing** problem, not a design problem. Diagnose in this order:

1. `min-width: 0` on flexible children that contain long unwrappable content
   (labels, code, monospace slugs). Without it a flex/grid child refuses to
   shrink below its min-content width and pushes siblings off-canvas.
2. `overflow-x: auto` on wide data regions (tables, tab strips) with the
   children at their natural width, instead of letting the page scroll.
3. Wrap rather than clip tab strips once the label count exceeds the available
   width — `flex-wrap: wrap` keeps every label readable and pushes content down
   instead of off-screen.
4. Reclaim vertical space by moving a wrapping nav to its own full-width row
   instead of shrinking controls until their labels vanish.

Verify with the probe above (`horizontalOverflow: false`, no entries in
`bleed`), not by eyeballing a scaled screenshot. Also give a real
`disabled`/`aria-disabled` treatment to primary buttons gated on selection —
`opacity` on a filled accent button still reads as the strongest control on
the page, so a disabled primary needs its fill replaced, not just dimmed.

For iterative deployments, make every browser navigation use a unique cache-busting value and first verify the fetched public HTML references the expected final JS/CSS hashes. A fixed cache-buster can repeatedly serve an older HTML shell and produce stale screenshots even while newly emitted assets are live. If visual review contradicts source/deployment evidence, compare the exact loaded asset hash before editing again.

**Be aware of CDN caching you do not control.** When the public host sits behind
a CDN and the served CSS is still the old bytes after a service restart, the
fix is to version the asset reference in the HTML (`app.css?v=<date>`) so the
HTML itself busts the cache, and to bump it on every subsequent CSS/JS change.
Verify by fetching the versioned URL and grepping for the specific new rule —
"the file returns 200" says nothing about which bytes came back.

Before requiring a console-clean public preview, give standalone/new SPAs an explicit favicon (a tiny inline SVG data URI is enough). Otherwise Chromium requests the host-level `/favicon.ico`; a missing favicon creates a noisy 404 that can fail an otherwise clean UI E2E. Diagnose console resource failures by recording `message.location().url` or the failed request URL before changing product code.

In browser harnesses, scope repeated labels to their semantic container and use exact accessible names for short navigation labels. For example, `getByRole('button', { name: 'Rumah' })` can also match “Perbarui data rumah”; prefer the bottom-navigation locator plus an exact `Rumah` match. Treat strict-mode ambiguity as a harness defect, tighten the locator, and rerun the complete flow rather than patching the UI.

For overlay defects, pair screenshot review with measured DOM geometry and stacking evidence. Record the overlay's `getBoundingClientRect()`, computed `position`/`inset`/`z-index`, parent element, and ancestor transforms. If geometry proves a full-viewport overlay but chrome remains bright, inspect competing layers such as skip links and sticky headers before changing inset or portal code. Portals solve containing-block constraints; they do not automatically outrank higher-`z-index` chrome. Also check for stacked/nested modals, which can make backdrop coverage look uneven.

Check at minimum:

- clipped labels, captions, controls, and adjacent carousel slides;
- placeholder or fallback media occupying the primary composition;
- hidden mobile elements that still reserve layout space;
- horizontal overflow, ambiguous card-rail peeks, and undersized touch targets;
- contrast, readable metadata, heading wraps, and whether primary content appears early enough.

### Searchable selects and tenant/workspace switchers

When the user asks for a searchable select, implement **one combobox control**, not a separate search input plus native select. The selected label should occupy the editable combobox input; focusing/opening it reveals the option list, typing filters that same list, and choosing an option both commits the stable ID and restores the selected label. Preserve authorization by deriving options only from already-allowed tenants/workspaces; filtering must never broaden access.

Use combobox semantics (`role="combobox"`, associated label, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`) with a named listbox and options. Support Escape to restore the committed label and close, Enter to choose the first visible option, pointer selection without premature blur, an explicit empty result, and unique IDs when desktop and mobile render parallel navigation trees. Prefer an existing accessible combobox primitive when installed; otherwise keep the custom implementation minimal and test keyboard, filtering, selection, and mobile-sheet behavior.

Update tests and browser harnesses to reflect displayed labels rather than internal IDs. Scope option queries to the named listbox because unrelated native selects elsewhere on the page also expose `option` roles. Target the input explicitly as `getByRole('combobox', {name: ...})`; a broad label query may ambiguously match a similarly named listbox. When public tenant labels differ from fixtures, fetch/use live authorized labels for E2E selection instead of hard-coding stale names. Verify the exact public flow: open sidebar, focus combobox, type a partial label, select the filtered option, and prove tenant-scoped content changes.

### Compact date strips and paged selection

Treat the strip's visible date range, the explicitly selected date, and the real current day as three separate states:

- Keep a non-null **view anchor** that determines which 5–7 dates are rendered.
- Keep **selection nullable**. Previous/next range navigation moves only the view anchor and clears selection, so no date remains visually active merely because it anchors the new range.
- Render the **today marker independently** of selection (for example, a subtle corner dot). Today may be marked without being blue/selected, and a selected non-today date must not inherit the today marker.
- Clicking a date explicitly selects it and may recenter the view anchor. Use the selected date when present and the view anchor otherwise for loading the visible day's content.
- Keep compact two-line cards legible by sizing the numeric date line separately and overriding inherited button gaps (`gap-0`, tight line-height) rather than shrinking both lines indiscriminately.

Add a focused interaction check: initial state has exactly one selected date and one today marker; after previous/next navigation there are zero `aria-pressed="true"` date buttons; clicking a visible date restores exactly one selection. Keep the marker accessible with a label/title while avoiding duplicate visible text that crowds the compact card.

#### Equal-size nav tiles and per-day completion bars

When the user asks for navigation arrows "the same size but a different colour", honour the size and differentiate by **treatment**: put arrows in the same grid tracks as the day cards (`grid-cols-9`, seven days + two arrows) so heights and widths match, then give the arrows a muted `--soft` fill and a larger, heavier chevron. Arrows left as small square icon buttons look like a different component; arrows left white look like **two empty day slots** — a vision pass literally reported that, and it is the expected reviewer reaction. Arrows are still exempt from the `aria-pressed` date-button assertions above, so keep them labelled `Previous week` / `Next week`.

For completeness per visible day, render a 2px track plus fill inside each card: empty track when nothing is due, `--primary` fill otherwise, `--success` at 100%, and the selected card inverts its fill to white. Put the exact numbers in `title` (`Monday, December 28, 2026 · 2 of 4 complete`) and leave the accessible **name** as the plain date, so existing name-based date tests and screen readers are untouched.

Two traps that survived a first implementation:

- **Do not synthesise a minimum fill** (`width: max(percent, 6%)`) to keep a 0% bar visible. It renders as a blue speck that reads as real progress. Make the *track* darker instead and let the fill be honestly zero.
- **Ground truth is measurement, not the screenshot.** Read the fill element's width per card and compare against the percentage you expect:

```js
[...document.querySelectorAll('[aria-label="Choose day"] button')].map(b => ({
  label: b.getAttribute('aria-label'),
  title: b.getAttribute('title'),
  w: Math.round(b.getBoundingClientRect().width),
  fill: Math.round(b.querySelector('span[aria-hidden] span')?.getBoundingClientRect().width || 0),
}))
```

A vision review of the same pixels confidently misread a 2/4 fill as "~20%" and called a correct card empty. Use the screenshot for tidiness and affordance, the numbers for values.

#### Feed the strip from the endpoint that is already loading

Prefer extending the existing day response (add a `week: [{date, due, done}]` array to `/api/todos/today`) over mounting a second `useLoad` in the same component. A second request doubled `api.get` call counts and broke ~20 existing UI tests at once with `expected "get" to be called 2 times, but got 4`; it also duplicates the due/completion query. If a genuinely separate subroute is needed, place it **before** any parameterised matcher such as `^\/api\/todos\/(?!today$)([^/]+)$` — the lookahead only excludes the literal `today`, so `/api/todos/summary` is swallowed by the detail route and answers `400 "Todo not found"`, which is easy to misdiagnose as an auth or data bug. See `references/day-strip-completion-bars.md` for the shared-predicate extraction that keeps the bar and the "Completed" badge in agreement.

### Grid cards that do not fill their tracks

When a laptop screenshot shows large content-dependent gaps between cards, distinguish an empty grid column from an intrinsically sized child inside a wide occupied track. Measure the grid and card bounding boxes at the reported viewport; similar column origins with varying card widths usually mean the child is shrink-to-fit (commonly a button whose default width does not stretch through an extra wrapper). Prefer the smallest native CSS correction at the shared card selector, such as `width: 100%`, rather than redesigning breakpoints or changing the column count.

Verify every sampled card approximately fills its expected track (`card width >= grid width / column count - gap tolerance`), confirm `scrollWidth <= clientWidth`, capture a fresh public screenshot, and inspect both the repaired grid and adjacent controls for regressions. Derive the canonical host and mount from active routing/runtime configuration rather than assuming older deployment documentation is current; require the public HTML, asset hash, API health route, authenticated target route, and screenshot to come from the same host.

Treat screenshot findings as test failures: revise the same preview, rebuild, republish, and capture fresh screenshots. Do not share the review URL as ready while a central interactive surface visibly looks unloaded, clipped, or structurally empty. DOM presence and HTTP 200 remain transport/render evidence, not visual-polish evidence.

### Reference-artifact fidelity for interactive canvases

When implementing from supplied static design HTML, compare both what the reference contains and what it deliberately omits. Library defaults and previously useful widgets can become fidelity defects even when functional. For graph/map/canvas surfaces:

When a hierarchical mind map mixes unrelated paths, first inspect the layout algorithm: independent row counters per depth do not reserve a subtree's vertical span. Prefer a dependency-free post-order tidy-tree layout for ordinary trees—leaves consume global vertical slots, parents center between their first and last direct child, sibling ordering is stable, and unplaced/cyclic nodes are guarded. See `references/tidy-tree-mindmap-layout.md` for the algorithm and focused invariants.

1. Search the reference artifact for minimaps, zoom controls, filters, inspectors, and overlays before retaining implementation equivalents.
2. Render the exact data-backed public route; empty-state or local-fixture screenshots can miss overlays that obscure real nodes.
3. Inspect edge containment after auto-fit. A successful fit can still leave nodes or handles against the boundary when overlays consume viewport space.
4. Remove an unreferenced obstructive widget rather than styling around it. Preserve useful accessible controls when they do not materially contradict the design.
5. Add modest native canvas fit padding when content crowds or clips at edges, then rebuild, republish/restart, and revisit the same route with a fresh cache-buster.
6. Require the follow-up screenshot to prove the overlay is gone and all visible nodes, labels, and handles are contained before release.

For populated carousels, verify the active image, caption, controls, and pagination form one coherent frame. Labels and metadata must be complete; outgoing or adjacent slides must not appear as accidental slivers. Also inspect whether the selected image plausibly matches its record. If genuine backend/gallery data is semantically mismatched, report it as a data-quality issue rather than fabricating replacement content in a visual-only redesign.

If the normal browser automation path times out, fall back to installed headless Chromium with an explicit viewport, virtual-time budget, `--dump-dom`, screenshot, and captured stderr. Re-run against the exact public URL. Distinguish harmless host-level Chromium noise (such as DBus/AppArmor messages) from page runtime failures using the rendered DOM and screenshot; do not encode a transient browser startup failure as a permanent tool limitation.

### Pixel-level proof for decorative CSS effects

For complaints that a decorative effect "appears on top" or "disrupts the components" (sheen,
gloss, glow, grain, sweep overlay), the defect class is usually paint order: a `::before`/`::after`
overlay paints above its own element's text, and the usual `position:relative; overflow:hidden`
patch also clips focus rings. Fix by making the effect a **background layer** animated with
`background-position` — backgrounds are behind content by construction — and add
`animation:none` to `:disabled` so disabled primaries stop moving.

When browser automation is unavailable, a headless `--screenshot` plus Pillow probes yields harder
evidence than a look at the pixels:

- **Containment:** sample a 6–10 px ring outside the element's known rect and require zero pixels
  above a brightness threshold; `bright ring pixels: 0` is the assertion.
- **Legibility:** report the brightest fill pixel in text-free rows; a subtle `#fff3` sheen stays
  under ~205 while glyphs hit 255.
- **Motion:** two screenshots diffed across a 4 s loop that show `0` differing pixels mean the
  animation never applied. `--virtual-time-budget` does not advance `@keyframes`, so to prove motion
  in one shot render N copies with `animation-delay:-0.2s|-1s|-1.9s|…` and confirm N distinct
  sweep offsets.
- **Zoom first:** crop and LANCZOS-upscale 4–5× before asking a vision model anything. Full-page
  screenshots of ~100 px buttons produce confident "no sheen" false negatives.

Verify the served bundle too: same-filename CSS needs a `?v=<date>` bump in the HTML plus a grep
for a marker unique to the fix (absence of the old `:after` rule is the cleanest), because the
versioned URL returning 200 says nothing about which bytes came back.

See `references/pixel-measured-css-effect-verification.md` for the copy-paste background-layer
sheen recipe, the static CSS harness, and the measurement script shape.

## Editable subpath / slug fields

When a record gets a user-editable URL segment (program slug, tenant handle, vanity path), the reviewer expectation is that it reads as a **path**, not as a second name:

- Place the field **immediately below the record's name field**, inside the same identity block — not at the bottom of the form next to unrelated attributes. Put it directly after the name input so it reads as "here is the name, here is its address".
- Render the fixed portion as a **non-editable prefix inside the same bordered control** (`{origin}/programs/`), with only the segment editable. A bare `/programs/…` hint below a plain text input is not enough — the user asked specifically for a prefixed, non-editable prefix. Use the public origin plus the product's real public path; never interpolate a deploy basename (see "The prefix must be the public address" below).
- Keep the hint line for the resolved absolute URL, and fall back to the format rule while the value is invalid, so the reviewer always sees either the result or the constraint.
- Prefix must never truncate. A flex row with a long host ellipsizes the prefix exactly where the distinguishing segment lives. Prefer a two-line stack (`flex-direction: column`) — prefix on its own line, editable segment full-width beneath — and verify untruncated at the narrow form width, not just at desktop.

Two concrete bugs this shape produces, both caught only by inspecting rendered text/computed style:

- **Prefixed twice.** Building the prefix as `${base}/programs/` and then rendering `{prefix}programs/` yields `/programs/programs/`. Keep the full path in one value and render it once; assert the rendered string, not just that it contains `programs/`.
- **Label rule re-cases the prefix.** A shared rule like `.field span { text-transform: uppercase; font-weight: 700; letter-spacing: .08em }` has higher specificity than the new component class, so the prefix renders `HTTPS://DEV-HOST/PROGRAMS/...` and reads like a label. Scope the override to beat it (`.field .path-prefix`) and verify `getComputedStyle(el).textTransform`, not the visual guess.

Verify by measurement: prefix and input rects must not overlap, `prefix.scrollWidth <= prefix.clientWidth + 1`, and the composed prefix text must contain the path segment exactly once.

### The prefix must be the public address, not the deploy path

Deriving the displayed prefix from the bundler base (`import.meta.env.BASE_URL`, `window.__BASENAME__`, `document.baseURI`) is the single most common way this field ships wrong:

```ts
// WRONG: the deploy base leaks in (preview renders /previews/<slug>/programs/, prod /projects/<app>/programs/)
`${location.origin}${import.meta.env.BASE_URL.replace(/\/+$/, '')}/programs/`
// RIGHT: what a member would type or share
`${location.origin}/programs/`
```

The asset base is deployment topology; the address users copy is a product contract. Keep them as separate constants, and if a real public mount subpath exists, expose it explicitly as a public-base env var instead of reading it off the asset base. The reviewer's complaint ("why does it have `/previews/<slug>`?") is the tell that the two were conflated.

For the test, assert the **literal** expected string (`http://localhost:3000/programs/`). A test that computes the expectation from `BASE_URL` re-derives the bug and passes while the UI is wrong.

### Default the segment from the name, then stop tracking

An empty slug field on a record that already has a name is a data-entry chore. Derive it from the name while the admin has not touched it:

```ts
slug: slugEdited ? form.slug : slugify(identity.name)   // slugify must mirror the API's
```

- Initialise `slugEdited` from whether the saved slug differs from `slugify(savedName)` — a slug that differs was chosen deliberately and must survive renames, because it is the link members already hold.
- An emptied slug on blur clears the flag and resumes tracking.
- Mirror the backend `slugify` exactly (same lowercase-alnum-runs-joined-by-dashes rule) so the derived value passes server validation on first save. Add one focused test for the derivation, one for "custom slug survives rename", and keep the mirror next to the form types rather than duplicating it per component.

## Verifying a rendered control that tests cannot find

When a Testing Library query fails with "Unable to find an element with the text" but the source clearly renders it, do not guess at matcher variants. Write a throwaway debug test that dumps the real DOM and delete it afterward:

```js
render(/* same tree as the failing test */)
await screen.findByLabelText('Public address')
console.log('PREFIX=', JSON.stringify(document.querySelector('.path-prefix')?.textContent))
console.log('HINT=', JSON.stringify(document.querySelector('#slug-hint')?.textContent))
```

The dump immediately distinguishes the three usual causes: the string is split across elements, the value is duplicated (`/programs/programs/`), or it comes from an env/base value different than assumed (`import.meta.env.BASE_URL`, not the vite `base` literal — jsdom often reports `/` where the build has `/previews/<slug>/`). Fix the source, assert against the same expression the component uses, and remove the debug file.

## Completion requires the running app

For every completed implementation, rebuild and restart or republish the actual application as its runtime requires, then verify the changed interaction on that running instance. A successful source edit and local build are intermediate evidence only; never report the implementation as complete or tell the user they should see it until the deployed/restarted app serves the new asset and the exact UI flow has been exercised.

When a user says the current app still looks unchanged, first compare the live HTML and loaded asset hashes with the latest build. If they differ, deploy/restart the existing implementation before making more source edits. For static SPAs, publish fresh build output to the active document root and verify public HTML references the new hashed assets; use a unique cache-busting URL for CDN/browser caches. For process-backed applications, restart the owning service and verify readiness before browser QA.

End visual implementation reports by distinguishing source/build, restart or publication, and exact running-app verification. If any boundary is pending, label it pending rather than “implemented” or “done.”

## Compact checklist rows with default-aware quick actions

When refactoring repeated, fully expanded logging cards into a compact checklist, separate the common path from customization:

- Keep rows collapsed by default and make the row expander an explicit accessible button with `aria-expanded`; do not wrap the whole card in a link or button when it contains other controls.
- Replace low-value secondary prose or configuration metadata with labeled chips that show the effective defaults users are about to submit (for example, `Khushuk: Good`, not merely `Good`). Resolve each chip from the configured default value to its human-readable level label.
- Put a per-row quick action outside the collapsible panel. Its accessible name must include the todo title, and activating it must not toggle or expand the row. **Hide it while the row is expanded** (or relabel it) — the expanded panel already carries the full log action, and two same-verb buttons ("Log defaults" + "Log <title>") on one card read as a duplicate rather than a shortcut.
- Quick logging submits all configured criterion defaults plus only the remaining repetition progress, where repetitions apply. Guard double activation synchronously, reload after success, and never delete or replace existing logs until every replacement write succeeds.
- **Decide replace-vs-append per log kind, and mirror the existing full-submit semantics.** A default quick action that is a shortcut for "log this criterion today" must replace the same day's entry for each criterion (post the new value, then delete the superseded same-day rows, and only after all writes succeed) — appending blind duplicates the criterion rows and inflates the history. Other days' entries are history and must never be touched. If the existing Submit path already does this, copy its rule instead of writing a simpler `POST` loop.
- Make the expanded history legible: each row needs the criterion name and its level label (`Khushuk: Good`), not a bare `Logged +2`, because several rows with identical numeric values are otherwise indistinguishable from a duplicate submission.
- Expand only for customization: criterion controls, optional note, the full log action, current-day history, and undo belong inside the panel.
- Keep title and progress in shrink-safe siblings (`min-width: 0` for the title region; fixed-width progress/action region) so long titles cannot vertically fragment counts or push actions off-screen.
- Test the collapsed state, labeled chips, non-expanding quick action, exact default payloads, remaining-repetition behavior, double activation, failed-write preservation, expanded customization, and mobile overflow. A screenshot alone does not prove event isolation or write safety.

This pattern is preferable when most entries use defaults and customization is exceptional: optimize the default path to one tap without hiding the meaning of that tap.

## Communication

Use concise status labels, and make them truthful about current execution:

- `WORKING` only while code, tests, deployment, or an explicitly tracked background process is actively running.
- `VERIFYING` only while verification commands or interactive checks are actively underway; do not leave this label in place after stopping.
- `READY FOR REVIEW` only after the exact public user interaction has passed.
- `BLOCKED` or `STOPPED / pending verification` when no work is currently executing.

When users have questioned whether work stopped, proactively post the next state transition when a background process completes; do not require them to ask again. Distinguish implementation completion, server restart, artifact publication, and public interaction verification.

Never say “done” or imply the user should see a preview-only change on production. Do not promote backend data, generated URLs, HTTP health, or source tests into UI proof: for notification/navigation work, click the actual rendered dropdown item and prove the destination UI opens in the required state.

See `references/day-strip-completion-bars.md` for the full recipe: shared completion predicates, the `week` payload, the route-ordering trap that returns `400 "Todo not found"`, and the DOM measurement that settled a wrong vision read. See `references/truthful-status-and-role-sensitive-e2e.md` for role-overlap and exact-interaction verification patterns. See `references/preview-path-to-subdomain-migration.md` when moving previews off an in-app `/previews/<slug>/` path onto per-task subdomains (wildcard-cert check, vhost shape, 410 retirement of the old paths, port-in-use restart loop, and the library-wide doc sweep). See `references/distinct-detail-surfaces-and-session-reverts.md` for route-to-renderer disambiguation and safe correction when work touched the wrong UI surface. See `references/nested-spa-preview-publication.md` for a compact build-base, fail-fast publication, asset-graph, and blank-page diagnosis recipe. When legacy shared subpaths and root-mounted project domains coexist, use `references/canonical-host-and-build-base-discovery.md` to derive the canonical host and bundler base from active routing before deployment or E2E. For requests to copy an application rather than its marketing site, use `references/application-copy-targeting.md` to resolve the interactive target and verify functional parity. For whole-product visual migrations, use `references/full-product-ui-revamp-gates.md` to define a route/surface matrix, transactional navigation requirements, deterministic independent-review criteria, and release gates before implementation. When an approved HTML/CSS artifact must become a real data-backed frontend, use `references/exact-design-artifact-to-data-backed-frontend.md`; it prevents feature-list reinterpretation, requires settled API-backed screenshots, and covers fixed-mobile-nav screenshot artifacts.