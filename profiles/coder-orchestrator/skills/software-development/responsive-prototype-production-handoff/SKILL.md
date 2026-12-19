---
name: responsive-prototype-production-handoff
description: Implement an approved responsive UI prototype in an existing application while preserving interaction semantics, scoping regressions, and proving live viewport behavior.
version: 1.0.0
author: Hermes Agent
metadata:
  hermes:
    tags: [responsive-ui, prototype, implementation, browser-qa, tdd]
---

# Responsive Prototype → Production Handoff

Use when a user approves a static or interactive responsive prototype and explicitly requests implementation in the real application.

## Preview-first approval gate

When a website change requires user review before production, use a dedicated feature branch and isolated worktree, publish a separate public preview, and keep the production branch, primary checkout, and live deployment unchanged. Apply revisions only to the preview. Preview availability is **not** approval: merge, push, and deploy only after the user explicitly authorizes production. After approval, squash-merge, push, deploy, verify production, and only then remove the preview. If the user explicitly says **“not approved”** or rejects the preview, remove the public preview immediately without changing production.

See `references/preview-first-worktree-approval-gate.md` for the complete lifecycle, approval semantics, isolation checks, and cleanup checklist. For full-stack SPA previews, dirty-checkout build provenance, deep-link verification, snapshot-backed preview APIs, clean promotion, and concrete user-facing gate explanations, also see `references/clean-build-spa-preview-and-production-promotion.md`.

## Core workflow

1. Read the approved prototype, implementation plan, real page/component tree, shared styles, data helpers, translations, and nearby tests.
2. Treat the prototype as the visual and interaction contract, not source code to paste into production.
3. Preserve the real application’s data flow, routes, shared components, accessibility primitives, themes, and desktop/tablet behavior.
4. Apply only the user’s requested refinement to the approved baseline. A request to rename, reorder, or add icons to “every tab” applies only to navigation items already visible in that surface; it does **not** authorize promoting related routes into new tabs. Inventory the baseline navigation items before editing and keep that set unchanged unless the user explicitly asks to add or remove destinations. If they ask for “a little breathing room,” increase gaps/padding modestly while retaining measurable first-viewport requirements.
5. Use strict TDD for behavior changes: add focused failing tests, observe the expected failures, implement minimally, then rerun targeted and regression tests.
6. Scope responsive overrides under the page root. Never globally rewrite a shared card/grid to satisfy one mobile page.
7. Build and deploy using the project’s actual production path, then verify the public route with cache busting.
8. Commit and push only task-related files; leave unrelated untracked plans, uploads, databases, and artifacts untouched.
9. Replace a running compiled executable atomically: copy the new binary to a sibling temporary filename, set its mode, then `mv` it over the live path before restarting. Directly copying over an executing binary can fail with `Text file busy`.
10. Verify frontend deployment and API replacement separately. After restart, discover the actual listen address from service logs or sockets rather than assuming the development port. After the final static `rsync`, inspect the deployed `index.html` hash and probe that exact bundle for a semantic marker before browser QA.

## Filter-sheet pattern

For a mobile quick-filter rail plus bottom sheet:

- Put only quick pills in the horizontally scrolling region; keep the 44px Filter trigger in a fixed trailing column.
- Derive quick options from real helpers/data rather than hard-coding prototype labels.
- Copy committed filters into draft state when opening.
- Apply commits atomically. Cancel, close, backdrop, and Escape discard the draft.
- Restore trigger focus, trap focus, lock/restore body scroll, respect safe-area insets, and disable transition motion for reduced-motion users.
- Implement only filters supported by current contracts. Omit prototype-only fields rather than presenting fake functional controls.

## Production parity and responsive acceptance

- Bind production cards, counts, prices, routes, sessions, and carousel slides exclusively to real application data. Never add filler records merely to complete a prototype grid row.
- Preserve approved design outside the user's named deltas. Scope post-approval iterations to the requested component and viewport instead of rebalancing areas that already passed.
- Turn vague responsive deltas into measurable targets before delegation (for example, “50% shorter” becomes a bounded mobile card-height target), then verify actual pixels at the named viewport.
- A horizontally scrollable tablist may expose part of the next tab as an overflow affordance, but the active tab must scroll fully into view on initial mount/deep-link changes as well as after clicks. Distinguish intentional tab-strip overflow from page-level overflow.
- Larger typography plus fixed-height cards requires budgeting body space first: rebalance media/body rows, clamp secondary descriptions, and keep prices/actions visible. Never let a fixed CTA overlap copy.
- On mobile carousels, give captions, counters, dots, and placeholder labels separate geometry; desktop overlays commonly collide at narrow widths despite no page overflow.
- When absolutely positioned carousel stage, slide, and link share a grouped selector, apply footer reservation (`bottom`) only to the outer stage. Repeating it on nested absolute layers compounds the inset and creates a false empty block. See `references/mobile-carousel-absolute-inset-compounding.md`.
- For reported spacing/alignment defects, compare both outer bounds and nested padding. A hero and tab panel can share the same width while the tab scroller's extra padding makes their visual indentation differ. Normalize one mobile outer gutter before changing component sizes.
- Compact mobile session rows need stable anatomy: bound row height, clamp long titles, preserve booking state/action size, and prevent content length from changing the silhouette.
- When the user asks for cards to load vertically or reports horizontal card scrolling, fix the sibling-list axis first. Preserve each card’s approved internal anatomy unless they explicitly request a card redesign. Inspect shared rail rules for fixed flex-basis, overflow, snap behavior, and `!important`, then apply the smallest page-scoped mobile override.

See `references/mobile-list-axis-vs-card-anatomy.md` for the parent-list vs. card-anatomy diagnostic, minimal scoped CSS pattern, and rendered-geometry verification.
See `references/compact-pos-form-and-expense-corrections.md` for a focused TDD recipe covering responsive POS workspaces, modal form migration, required line-item totals, OCR prefills, and expandable expense rows.
See `references/mobile-section-document-reordering.md` when a desktop-owned section must move below tabs or to another semantic DOM position only on mobile.
See `references/program-detail-production-parity.md` for a concrete data-backed responsive handoff checklist.

## Simplifying an implemented prototype after launch

When the user removes a previously implemented mode, filter, or period selector:

1. Treat this as a product-model simplification, not merely a visual request to hide controls.
2. Choose the surviving canonical dataset from the user's intent and established semantics. If the user only says that multiple time ranges are unnecessary, preserve the broadest existing ranking (typically all-time) unless they name another source.
3. Remove the selector UI, component state, variant types/constants, period-specific copy, and duplicated data branches together. Do not leave hidden modes or dead data “for later.”
4. Preserve unrelated approved behavior literally: ranking order, layout, responsive treatment, theme support, accessibility, and tooltip/tap behavior.
5. Add a focused regression that asserts one canonical data list and the absence of the removed mode primitive/state. Run it red against the multi-mode implementation before simplifying.
6. In public rendered-DOM verification, assert both sides: canonical content is present and every removed control label is absent.

Prefer deleting mode machinery over adapting it into disabled or invisible configuration. Git history is enough if the modes may return later; do not retain dormant production complexity.

## Verification discipline

- Before accepting a delegated implementation of a broad, staged responsive plan, reconcile the actual changed-file list and diff against every approved stage. Build a short stage-to-file/test ledger (shell, each feature surface, shared controls, browser coverage) and inspect suspicious omissions before running final gates. A green build or newly added E2E files does not prove that untouched feature stages were implemented; if a stage was satisfied entirely by shared CSS, identify and inspect the exact selectors that provide that coverage.
- For a user-approved **whole-UI revamp**, reject shell-only or palette-only implementations even when tests/build pass. Wrapping legacy markup in a shell, adding surface class names, or appending broad global CSS overrides is not evidence that each named surface was migrated. Require material per-surface structure or explicitly scoped styling for every item in the approved ledger, including route branches that return before the shared shell, auth/invitation states, dialogs, notifications, account UI, empty/loading/error states, and mobile variants.
- Run independent plan-compliance review before commit/deploy, not only code-quality review. Compare approved scope with the actual diff and fail closed on suspiciously small diffs, untouched planned files, unused shell slots, duplicated legacy navigation, or CSS-string tests standing in for rendered behavior.
- Shared-shell navigation must be transactional: load destination data first, handle failure in the existing user-visible error path, then commit view and history; do not push duplicate history for the exact active destination. Keep **visual active section** separate from **exact current route**: project/workspace detail may highlight its parent section but must still allow Board and parent-list navigation; job/conversation routes may highlight Board but must still navigate back to the board landing. Test rendered detail→list, detail/full-page→Board, exact-route no-op, and load failures.
- Centralize application-owned `pushState`/`replaceState` in one helper that also records the last successfully rendered URL. Audit every route transition—not only shell clicks. For tabs, project details, and workspace boards, fetch all required data into locals first, then atomically commit related state and URL. Never set the selected tab/view/board before its request succeeds. On failed Back/Forward restoration, restore the last successfully rendered URL and retain the matching prior UI/data while showing accessible feedback. Add failure-path tests that assert UI, selected state, data, and URL together.
- Early-return authenticated routes must render inside the shared shell or a real shell variant retaining desktop/mobile navigation, account, and notification affordances. Wrapper classes around a standalone page are not shell integration.
- Mobile navigation presented as a modal drawer must use an established dialog primitive or prove focus containment, background isolation, body-scroll locking, Escape/backdrop dismissal, and focus restoration to the opener. A role plus autofocus alone is insufficient. If the primitive already renders a close control, remove the custom close and assert exactly one close control plus successful closure.
- Before rendering authenticated App tests, mock every bootstrap endpoint with its exact response shape—especially nullable endpoints—and wait for a route-specific landmark. Truthy placeholder responses such as `[]` in place of `null` can open unrelated dialogs and invalidate otherwise-correct route assertions.
- When eliminating global `header`/`nav` collisions, patch complete selectors rather than globally replacing substrings; blind replacement corrupts compound classes such as `.conversation-page-header`. Search immediately for malformed selector fragments and consolidate superseded rules in place instead of appending another override layer.

See `references/rendered-shell-route-regressions.md` for the rendered-test, transactional-popstate, shell-integration, drawer-close, CSS-scoping, and ad-hoc verification recipe.
- Treat generated Playwright suites as test code requiring review, not proof. Confirm that fixtures authenticate through the real supported public flow or deterministic test setup, that each named route and viewport is actually exercised, and that assertions cover the approved interaction contract. Do not announce authenticated public E2E as the next automatic step until credentials/fixtures and the deployed route are known to support it.
- When introducing a global React context into previously standalone public components, preserve isolated rendering: either give the context a safe production default (for example, the existing default language with a no-op setter) or update every component test/story host to use the provider. Run existing direct-render tests, not only new provider-aware tests; otherwise the app root can work while reusable components and legal-page tests break.
- Invoke focused Vitest files through the package executor (for example, `pnpm --filter frontend exec vitest run path/a.test.tsx path/b.test.tsx`). Do not append file arguments after an extra `--` to a package script unless that script is known to forward them correctly; it may run the whole suite and obscure feature regressions with unrelated failures.
- After any final repair—even a small compatibility fix—rerun the requested root production build and treat that newest run as the verification evidence before reporting completion.
- When a user marks up a screenshot, treat the marked pixels and their DOM element as the visual contract. Explicitly distinguish the eyebrow/kicker, primary heading, subtitle, and surrounding container before editing. Do not reinterpret “remove this text” as changing translations, typography, or a nearby heading. If the user says to hide the marked item, remove the rendered element from the exact route rather than merely stripping a prefix from its string.
- After a user rejects a visual interpretation, stop incremental styling guesses. Re-inspect the screenshot, trace the exact route/component, restate the one targeted element, and make the smallest DOM-level correction. Do not present unrelated earlier changes as satisfying the correction.
- If the user approves immediately after that clarification, approval applies to the corrected visual contract—not the previously rejected implementation. Ensure the correction itself is committed, included in the clean integration build, and verified in the route-specific production chunk before removing the preview.
- Run targeted lint on changed files as the feature gate.
- Run repository-wide lint too, but clearly separate pre-existing unrelated failures from changed-file failures. Do not silently fix unrelated code.
- Run feature tests and the production build independently so one pre-existing failure does not prevent collecting other evidence.
- A screenshot taken immediately may capture a loading state. Verify the API, then allow enough browser virtual time for the application and request to settle before judging data-backed geometry.
- At the named acceptance viewport, visually prove the requested content is fully visible, media/fallbacks load, spacing is comfortable, and no overlap or page-level overflow exists.
- Page-level `scrollWidth - clientWidth === 0` is necessary and **not** visual proof. In one mobile handoff it reported zero overflow at 390/768/1440 while the real defects were inside cards: a `flex-wrap` + `justify-between` header wrapped the counter onto its own line on only one card, and a 3-item `repeat(auto-fit, minmax(...))` grid left an empty cell beside the last button. Take an actual 390px screenshot and read the rendered card, not just the document metrics — a 1280px browser capture proves nothing about mobile even when the same session later resizes.
- Asymmetric responsive bugs usually sit in a container rule that is right for the majority of items. For a two-end header use `flex-nowrap` with `min-w-0` on the text side and `shrink-0` on the numeric/action side instead of `flex-wrap justify-between`. For odd-count grids choose an explicit mobile column count with the trailing item spanning both columns; `auto-fit` silently leaves holes.
- Exercise the primary interaction path, dismissal paths, keyboard behavior, focus return, theme variants, and console output.
- For tabbed or filterable JSON-backed pages, initial rendered content plus the presence of every control is not interaction proof. Activate at least one non-default period/filter through the rendered UI and assert a value that must change (range, leader, ranking, or score), then return to the default. A data-order self-check complements this cycle but does not replace it.
- Before promising **authenticated** public E2E, inspect whether the target route actually has an authentication flow, credentials, or a deterministic authenticated fixture. If the route is intentionally public, explicitly use and report public E2E instead of implying authentication was performed.
- For an async action that must open its result in a new tab, create the blank tab synchronously inside the user gesture, clear `opener`, navigate it after the API returns, and close it on failure. Opening only after `await` is commonly popup-blocked. Verify both the exact destination and failure cleanup; do not replace the current tab unless requested.
- Verify deployed asset timestamps/hashes and the cache-busted public URL.

## Approved-prototype recovery and production-contract reconciliation

- Before asking the user to restate or reapprove a prototype, search conversation history and inspect existing prototype routes/files. Treat the latest approved revision and its follow-up changes as the visual contract; do not recreate an artifact that already exists.
- Translate prototype-only choices onto real domain rules instead of copying illustrative behavior literally. For example, when production booking selects vouchers FIFO, present a selectable entitlement summary and let the existing booking flow choose the voucher; never invent voucher-selection APIs or fake records to mimic the mockup.
- Preserve unrelated dirty work in shared repositories. Stage, commit, and push only the feature files, then confirm the resulting commit contains the intended new files and excludes pre-existing modifications.
- A scoped commit does not make a build from a dirty workspace scoped: Vite/React and similar builds compile every working-tree modification. Before deploying, build from a clean worktree or temporary checkout at the committed SHA, then deploy that artifact. See `references/clean-artifact-deployment-from-dirty-worktrees.md`.
- Treat a clean-SHA build failure as a hard deployment gate, even when the dirty workspace builds. The dirty build may silently include unrelated uncommitted code or styles. Determine whether the feature truly depends on prerequisite dirty changes; commit only the minimal related prerequisites with focused verification, or revise the feature to build from HEAD. Never fall back to deploying, copying, or `rsync`ing the dirty-workspace artifact merely because targeted tests and a dirty-tree build passed.
- Enforce the gate operationally: run the clean-SHA build before any deployment command. If it fails, do not use a previously generated `dist/`, even if its feature tests passed and its bundle contains expected markers. Leave production unchanged and report exactly: committed/pushed, deployment blocked by clean-build failures. “Live HTTP 200” proves only that the old or dirty artifact is reachable; it is not evidence that the committed feature was deployed.
- When adding a mobile-only replacement component, do not remove the existing desktop control merely because the new component is hidden above a breakpoint. Render the original desktop component in a desktop-only wrapper and the new component in a mobile-only wrapper unless the task explicitly replaces both. Add an automated assertion that both viewport variants remain present and functional.
- If a delegated coding CLI has already written a substantial diff but stalls during verification, stop it after a reasonable bound, inspect the actual workspace diff, and run targeted tests, changed-file lint, build, commit, deployment, and route verification directly. The deliverable is the verified workspace result, not the delegate's final narration.
- When repository-wide lint fails, run changed-file lint separately and report both boundaries precisely. Do not fix unrelated lint debt as part of a focused responsive handoff.

## Pitfalls

- Asking for audience, action, tone, or approval again when the approved prototype and its latest revision can be recovered from history or the repository.
- Calling a loading-state screenshot evidence that cards are missing.
- Reporting first-viewport success without a settled screenshot.
- Declaring a responsive defect fixed from CSS declarations or nominally equal widths alone. Reproduce the user’s exact viewport/theme/data state and compare rendered outer edges, gaps, borders, controls, and overflow in pixels before deploying.
- Treating a technically non-overlapping carousel as visually acceptable. Mobile carousel acceptance includes composition: intentional crop, caption size/placement, arrow clearance from text, complete counter/dots, and no unexplained media-colored void. A labeled missing-image placeholder validates fallback geometry but does not prove real-image cropping; inspect a real-image slide separately when available.
- Misreading “same container” as “visually attached.” Shared centered width and vertical separation are independent requirements: use one shell primitive for horizontal geometry, then give the hero a complete bottom radius/border and an explicit gap before the tab bar.
- Repeatedly shipping incremental responsive guesses after the user reports the same visual defect. After one rejected fix, stop patching symptoms: restate the visual contract from the screenshot, use the exact requested delegation configuration when asked, independently inspect its diff, and withhold deployment until screenshot QA passes the named defects.
- Confusing list axis with card anatomy. “Cards listed vertically, not horizontally” means sibling cards must form a full-width column without list-level sideways scrolling; it does not mean stacking the image, body, and action inside each card. Revert rejected anatomy changes before fixing the parent list. Inspect high-specificity shared rules—especially `!important` rail rules—that can override an inline column declaration, then verify sibling positions and `scrollWidth <= clientWidth` at the named mobile viewport.
- Treating CSS-source assertions as visual proof. For creative prototypes, prefer viewport screenshot or DOM-geometry QA after the correction. If browser QA is unavailable, use a temporary `/tmp/hermes-verify-*` structural probe and explicitly label it ad-hoc verification rather than suite green.
- Letting pills and the fixed Filter button share one overflow container.
- Copying unsupported prototype facets into production as disabled or misleading controls.
- Claiming “all tests pass” when unrelated repository tests or lint fail; report exact commands and boundaries.
- Allowing an agent to deploy/commit without independently checking HEAD equals upstream and the public route serves the new build.

See `references/data-backed-mobile-search-verification.md` for a concrete verification recipe.
See `references/vite-rollup-vendor-chunking.md` when the production Vite build reports a monolithic JavaScript chunk; it covers dependency-free `manualChunks`, framework-family boundaries, size acceptance, and verification of every deployed chunk.
See `references/configurable-todo-edit-and-logging-integrity.md` **before delegating** any mock that supplies form/logging fields (recurrence, repetitions, auto-log, scoring criteria/levels/points, multi-select aggregations). Such a mock is a schema-and-identity change, not a styling task; that reference is the pre-flight rubric, and this class of work needs more than one review round. The defect classes that recurred: nested IDs stripped on edit load, sequential non-atomic multi-writes, empty-string "inherent theme" values defeating `??` fallbacks, auto-log that only fires on a page GET, config honored in the table but not cards/chart, a stale `defaultValue` after editing a level's points, delete-before-write data loss when re-scoring, and rejected writes that never surface in the UI. Launch/monitor shape for that class: `references/mock-field-implementation-defect-classes.md`.
See `references/post-mutation-api-cache-coherence.md` when a successful public mutation is persisted but its immediate UI reload remains stale; it covers `Cache-Control: no-store`, regression evidence, selector ambiguity, and expected login/CSP console noise.
See `references/backend-owned-reference-data-and-mobile-admin-handoff.md` when responsive admin cleanup also removes runtime frontend fixtures, adds scoped reference-data reads, and needs geometry-based mobile verification.
See `references/program-detail-tabbed-catalog-handoff.md` for tabbed catalog semantics, carousel/mobile-row geometry, deterministic active-tab alignment, and production-bundle QA.
See `references/desktop-session-calendar-detail-panel-handoff.md` for replacing a desktop upcoming-session rail with an initially empty selected-session details panel while preserving a separate mobile implementation.
