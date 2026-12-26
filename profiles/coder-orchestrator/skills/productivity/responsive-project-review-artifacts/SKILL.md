---
name: responsive-project-review-artifacts
description: Create evidence-backed, styled HTML project audits and improvement reports; publish them for review and verify both the artifact and relevant project checks.
version: 1.0.0
metadata:
  hermes:
    tags: [review, audit, html, responsive, verification, publication]
---

# Responsive Project Review Artifacts

Use when the user asks for a styled HTML report explaining what can be improved in an existing software project. This is a read-only review workflow unless implementation is separately approved.

## Workflow

1. Resolve the project root from current conversation context or durable project defaults.
2. Inspect source, schema, tests, runtime configuration, documentation, and current data where safe. Separate confirmed defects from recommendations.
3. Run independent audit tracks in parallel when useful: security/architecture and product/UX/operations. Require exact file and line evidence.
4. Re-run the repository's existing checks directly in the project workdir. Passing checks are a baseline, not proof that uncovered security or workflow defects are absent.
5. Rank findings by user impact and risk. Put production blockers first, then trust/workflow gaps, then maintainability and polish.
6. Create one self-contained responsive HTML artifact in the project's `docs/` directory. When the supplied source document contains screenshots, extract and place them beside the findings they evidence; follow `references/review-artifact-publication-permissions-and-visual-qa.md` for document-order mapping, honest captions, full-size links, and image-count verification. Include:
   - clear executive summary;
   - prioritized findings with evidence;
   - concrete next action for each finding;
   - staged delivery order;
   - verification baseline;
   - theme toggle;
   - mobile-safe layout, tables, long paths, and code references.
7. Publish the artifact to the configured review-document route and preserve its canonical source in the repository.
   - For a documentation set containing an HTML index plus linked Markdown files, publish the whole directory under one stable route (for example `/prd/<project>-features/`) rather than scattering files across unrelated URLs.
   - Use a responsive HTML index as the human-facing hub; keep Markdown files directly downloadable and use relative links so the set remains portable.
   - Deploy with deletion and explicit web-readable permissions (directories `755`, files `644`) so removed documents do not linger and nginx cannot return `403`.
   - Verify the index and **every linked document** publicly with a cache-busting query. Require HTTP 200, expected content type (`text/html` for the hub and normally `text/plain` for raw Markdown), non-empty bodies, and representative content—not only the directory root.
8. Run an artifact-specific self-check after writing it (viewport, theme or color-scheme behavior, breakpoints, reduced motion, expected links/findings). Then run the relevant project verification again after the changed artifact so verification evidence is fresh.
9. Before committing, inspect the changed paths and keep the report concise, KISS, and consistent with surrounding repository conventions. Check `git remote -v` before promising or attempting delivery. Commit only the intended artifact; push when a destination is configured. If no remote exists, preserve the local commit and report the missing push destination precisely—do not describe the artifact as pushed.
10. Final response must include the public report URL, the project's public URL when known, the checks that actually passed, and the commit identifier. Distinguish independent outcomes explicitly: public document publication may succeed even when repository push is unavailable.

## Evidence Rules

- Cite exact source locations; do not infer implementation from UI copy alone.
- Label conditional risks as conditional.
- Never invent metrics. Use measured values or explicitly marked unknowns.
- Do not present simulated/demo behavior as completed production behavior.
- A read-only design or audit request does not authorize product changes or deployment of product code.

## Artifact Quality Floor

- `<meta name="viewport">` present.
- Responsive at phone and tablet widths with no page-wide horizontal overflow.
- Body text remains readable; headings use fluid sizing.
- Tables become scroll containers or cards on narrow screens.
- Theme toggle has an accessible label and persisted preference.
- Visible `:focus-visible` treatment and reduced-motion support.
- Tokens drive colors and typography; avoid a generic SaaS dashboard aesthetic.
- The report is useful without requiring the reader to inspect source code.

## Blueprint + Multi-page Prototype Requests

When product planning combines a written MVP blueprint with a static multi-page prototype:

1. Read the supplied validation/review artifact first and treat validated decisions as architecture inputs, not optional background.
2. Resolve product inconsistencies visibly before defining entities, pages, or phases. Distinguish canonical records from workflow views so labels do not create duplicate domain objects.
3. Keep documentation and prototype as separate deliverables, cross-linked from one stakeholder-facing review page.
4. Prefer shared static CSS/JS for navigation, persisted theme, command palette, drawers, and modals; retain every requested route as a real HTML page.
5. Add a deterministic stdlib verifier for required files, internal links, viewport/theme/mobile hooks, prohibited frameworks, and validated product concepts. Run it after the final edit.
6. Publish a multi-page artifact by symlinking a named directory into the PRD web root rather than copying individual files. Publicly verify the review page, prototype index, and at least one interior page.
7. Stage only requested blueprint/prototype paths. Formatting or cleanup helpers must use an explicit file allowlist; never sweep every existing file in a shared `docs/` directory.

## Visual Matching and Ambiguous UI References

When the user asks to make one artifact or section look like another:

1. Treat quoted text as a visual locator, not necessarily a literal source string. Inspect the rendered target and reference URLs, including screenshots and DOM structure, before searching local files.
2. A `.md` URL may be rendered through a site-wide post-detail template even when the repository file contains only Markdown. Compare the server-rendered page chrome, typography, content width, metadata, navigation, and responsive behavior—not just the Markdown source.
3. Map the rendered section back to local source only after understanding both rendered states. Search nearby headings or content if the quoted locator is absent verbatim.
4. If browser automation is unavailable, fetch both URLs with a browser-like user agent and inspect their HTML/CSS; use a screenshot supplied by the user only when rendered evidence still cannot be obtained.
5. Do not stop at “text not found” or ask for a screenshot until both rendered endpoints and local sources have been inspected. Implement the smallest shared-style or targeted markup change, then verify the exact public route visually at desktop and mobile widths.

## Verification Pitfalls

### Requirement reversals must be propagated holistically

When a stakeholder changes a foundational invariant (for example, many resources per identity becomes exactly one resource per identity), do not patch only the sentence they mentioned:

1. Inspect the current canonical artifact before answering whether it was updated; never infer completion from an earlier attempted edit or summary.
2. Build a propagation list covering hero copy, package summary, decisions, data model constraints, routing, RPCs/error codes, migration, implementation surfaces, tests, operations, acceptance criteria, and approval gate.
3. Remove superseded architecture rather than retaining it as an unexplained option. Search explicitly for stale route names, selectors/default preferences, old limits, obsolete identifiers, invitation identity fields, and tests based on the prior model.
4. Preserve internal identifiers when still needed for relationships, authorization, storage, admin, and audit, while separately removing unnecessary user-facing routes or selection concepts.
5. Run positive assertions for the revised invariant and negative assertions proving obsolete claims are absent. Parse the HTML, then fetch the public URL with cache busting and byte-compare it to the canonical source when static publication should be exact.
6. Only say “updated” after those checks pass. If a previous response overstated completion, acknowledge it directly and finish the correction before reporting success.

- A quoted heading may identify a rendered card or post section without existing verbatim in the checked-in source. Literal search alone is insufficient evidence that the requested UI is absent.
- Verification run before the artifact edit becomes stale after the edit. Re-run the relevant canonical command after the final write, even when the artifact is documentation-only.
- Fresh verification evidence can be command-sensitive. If the workspace/runtime explicitly requests a canonical command, run that exact command after the last edit (for example, `pnpm run build` rather than relying on a prior successful `npm run build`), even when both invoke the same package script.
- A public `curl` 200 verifies publication, not visual quality. Also run deterministic HTML checks; use browser/mobile inspection when available, but do not treat unavailable browser automation as a blocker when source checks and HTTP verification pass.
- For a standalone interactive HTML prototype with no canonical suite, create a focused temporary verifier under `/tmp` using the host language's OS-safe tempfile API and a `hermes-verify-` filename prefix (for example, Python `tempfile.NamedTemporaryFile(prefix='hermes-verify-', ...)`). Use that API directly on the first verification run: shell `mktemp`, redirection, or a manually named `/tmp` script does not satisfy a requirement that explicitly calls for an OS-safe tempfile API, even if its filename matches. Assert the exact changed behavior in the artifact source—responsive hooks, initial media fit, overlay geometry, guide lines, interaction handlers, persistence, accessibility hooks, cross-links, and requested read-only/mutation semantics as applicable—run it, and clean it up in a `finally` block. Report this explicitly as **ad-hoc artifact verification**, never as the application suite being green. Run it after the final artifact edit and before committing or calling the artifact done. If the verifier itself has a syntax error or an assertion exposes a mismatch between intended wording and the artifact, fix the verifier or artifact and rerun; only the final successful rerun counts as evidence. Never cite an earlier pass after either artifact changes. When publication is also claimed, verify each public response separately (HTTP status plus source/body match when static artifacts should be byte-identical); transport checks complement rather than replace artifact assertions.
- Build output can regenerate ignored files. Confirm the staged diff contains only the intended report before committing.
- Nginx warnings are not failures when `nginx -t` explicitly reports successful syntax and configuration tests; report only actionable blockers.

- When a review artifact is generated from canonical Markdown and later amended (appending new sections rather than a holistic rewrite), do **not** convert only the appended fragment with a bare `markdown.markdown(...)` call and splice it into the existing HTML. Plain `markdown` emits no heading `id` attributes, so the new section's headings lose the `id` slugs that TOC anchor links depend on (and `tables`/`fenced_code` extensions are not reapplied to the fragment). Either regenerate the whole HTML from the full Markdown source (so slugification and extensions apply uniformly), or re-apply the exact same slug/extensions pipeline to every injected heading. After either path, verify each injected heading carries its `id` and that the matching TOC link resolves — a public HTTP 200 does not catch a dangling anchor.

## Library-Usage Explainers

When the user asks "how is library/integration X used for each feature in project Y", that is a source-backed explainer, not a defect audit. The reader must be able to answer: what does the library do, what does my app do, and where is each proven.

1. Read the upstream README/docs **at the pinned version** first and extract its advertised capability list. That list becomes the checklist you must answer for every item: used, or deliberately not used.
2. Read the real integration source end to end — runtime/wiring module, server entry, run manager, store, client. `file:line` from those files is the evidence.
3. Lead with an **ownership boundary** section (library-provided vs application-owned) before any feature walkthrough. It prevents the reader attributing app behavior to the library, and vice versa.
4. Diagram the **real code path** (request → session → stream → interruption → decision → resume → persist), not the generic architecture picture from the library's docs.
5. Include an **evidence matrix**: feature, used?, owner, `file:line`. Mark unused capabilities explicitly with a status pill and a one-line reason — "what are we not using?" is the most common next question and silence reads as an oversight.
6. Separate **runtime state from application state** in the persistence section. Conflating them produces exactly the wrong follow-up ("can we just swap the state dir for a database?").
7. State limits honestly: what demo/simulated mode does not exercise, what lives in memory and dies on restart, what is not validated at runtime. An explainer that lists only strengths is not trusted.
8. Close with phased next steps, each tagged with whether it needs new infrastructure.

The deliverable is long-form; keep it scannable with a sticky TOC, numbered sections, and code excerpts trimmed to the lines that carry the claim. Verify as in the main workflow — source exists, published route returns HTTP 200 with an exact body match, plus deterministic HTML assertions for viewport/theme/reduced-motion hooks.

## Supporting References

- See `references/cross-product-feature-absorption.md` when one existing product should absorb capabilities from another; it covers Keep/Absorb/Reject mapping, target-model reuse, three distinct interactive prototypes, recommendation discipline, metric consistency, and implementation gating.
- See `references/qa-notes-to-improvement-plan.md` when stakeholder QA notes mix successful checks, questions, disabled controls, empty data, confirmed defects, and roadmap ideas; it covers evidence classification, minimum plan shape, and verification targets.
- See `references/open-design-vps-artifact-retrieval.md` when an authenticated OpenDesign URL is backed by a project stored on the same VPS; it covers `OD_DATA_DIR`, canonical artifact paths, conversation verification, and stale Next.js cache pitfalls.
- See `references/static-shell-backend-runtime-audit.md` when a deployed static frontend returns 200 but API-backed flows fail; it covers proxy/upstream/service tracing, bootstrap cycles, and conservative readiness classification.
- See `references/evidence-backed-improvement-audit.md` for the compact audit rubric and report content pattern.
- See `references/holistic-prd-revision.md` when stakeholder decisions must be integrated across an existing PRD rather than appended; it includes consistency checks, critique prompts, architecture defaults, and deterministic verification.
- See `references/review-artifact-publication-permissions-and-visual-qa.md` when a PRD symlink returns 403 or a design-heavy artifact needs rendered desktop/mobile QA and cache-busted content verification.
- See `references/non-destructive-live-security-assessment.md` for public web vulnerability reviews: safe testing boundaries, parallel evidence tracks, minimum-evidence handling for exposed datastores, severity discipline, report structure, and publication verification.
