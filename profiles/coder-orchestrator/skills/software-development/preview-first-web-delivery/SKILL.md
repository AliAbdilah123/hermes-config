---
name: preview-first-web-delivery
description: Safely implement and publish isolated web UI previews without changing production, including dirty-checkout handling, default-branch discovery, verification, and approval gates.
version: 1.0.0
metadata:
  hermes:
    tags: [web, preview, worktree, deployment, approval-gate]
---

# Preview-First Web Delivery

Use for material website UI changes that must be reviewed at a public preview before production integration.

## Workflow

1. Resolve the remote default branch from `refs/remotes/origin/HEAD`; inspect remote branches if it is absent. Never assume `main` versus `master`.
2. Fetch that branch with `git fetch --prune origin <branch>` and record `origin/<branch>`'s SHA. Do not use `git pull` for preflight.
3. Inspect `git status --porcelain`. Never stash, reset, overwrite, or build from a dirty shared/production checkout. If it is dirty, preserve it untouched and create a separate feature worktree directly from the fetched remote ref.
4. Implement only the requested UI scope in the isolated worktree. If the user requires a named coding model, probe the exact model and reasoning tier before launching the full task.
5. Run focused tests and the production build from the final workspace state. Keep unrelated baseline lint/full-suite failures separate from changed-file verification: report the full-suite totals and stack traces truthfully, then run feature-focused tests and changed-file lint without editing unrelated baseline code. When linting from a nested package directory, normalize Git's repository-relative paths first (for example, strip `apps/web/`) so a “no files matching” invocation error is not mistaken for lint evidence. If the feature altered shared query code, rerun the complete owning backend suite after focused regressions pass.
6. Publish previews on their own subdomain (`dev-<app>-<slug>.<domain>`) and build at the subdomain root (`VITE_BASE=/`). Never mount a preview under an in-app `/previews/<slug>/` path: a path prefix forces asset rewriting plus a router basename and leaks the deploy detail into the URLs the app renders. Treat the preview build as fresh deployment evidence even if a prior production-base build passed.
7. Publish to a unique non-production directory. Use a clean-copy operation such as `rsync --delete` only against the exact preview directory. If the change depends on backend behavior, a frontend-only preview against the unchanged production API is not a working preview: run an isolated preview API on a separate port and a copied/sanitized database, proxy it under the preview namespace, and inject that preview API base into the SPA. Never edit or migrate production data for review.
8. Verify the preview end-to-end, not by HTTP status alone. Add explicit web-server locations for the SPA and any isolated preview API, with the preview's own SPA fallback and correct router basename/API base; otherwise production fallback can return HTTP 200 while React renders `Page not found`, or the UI can silently exercise old production backend behavior. Before starting a new service, check that its chosen loopback port is free and identify any listener; after startup, verify the service is active and assert the health response's expected content type and body marker—not merely status 200, because an unrelated SPA can answer successfully on a collided port. Verify root and deep routes contain the preview HTML marker, public hashed JS/CSS have JavaScript/CSS MIME types, and the preview API returns JSON rather than SPA HTML. Then render the exact public URL in a real headless browser. Inspect rendered DOM or screenshot for expected content, assert `Page not found` and known runtime errors are absent, and check relevant console errors. For an authenticated greenfield app, start from a fresh browser and prove registration/login plus the primary setup action are available through the UI; API-only setup does not make a public preview reviewable. Compare production asset hashes/state before and after to show production stayed unchanged.
9. Push the feature branch when required, then finish publishing and verifying the preview before reporting completion. A coding-agent completion, commit, passing tests, or the phrase “preparing/publishing the preview” is only intermediate progress—not the deliverable. Distinguish precisely: **implemented locally** (no URL), **published but unverified** (URL exists but is not reviewable), and **publicly verified** (exact public route, isolated API, assets, required role flow, browser DOM/console, and production isolation pass). Only in the third state provide the preview URL and request approval. If publication is blocked, report the concrete blocker rather than promising the URL later.
10. Merge and deploy production only after explicit approval. Remove rejected previews promptly and remove approved previews only after production verification succeeds.

For backend-dependent previews, follow `references/full-stack-isolated-preview.md` for the loopback API, copied database, Nginx proxy, build variables, and content-level verification pattern. For schema/API/UI changes in repositories with unrelated baseline failures, use `references/full-stack-verification-boundaries.md` to separate complete-suite, changed-file, focused-flow, preview transport, and browser evidence accurately.

For dependency-light plain HTML/CSS/JS prototypes with a Python stdlib shell served under an nginx project subpath, follow `references/stdlib-prototype-subpath-delivery.md`. It covers relative asset paths, hash routing, JSON-vs-SPA fallback, cache-busted visual fixes, browser geometry checks, and final public E2E.

For map interfaces that visualize regions/polygons and for standalone HTML mockups that risk silent truncation, follow `references/map-region-preview-integrity.md`. It requires geometry provenance (never present synthetic polygons as verified boundaries) plus served-file completeness, desktop/mobile rendering, and cache-busted public checks before sharing.

For a root-mounted static site deployed directly through nginx, follow `references/static-site-origin-deployment.md`. Normalize copied directories to `755` and files to `644`, then verify loopback with the production Host header before public HTTPS; preserved `600` source files otherwise produce a misleading `403` despite a valid server block.

For a Go binary embedding a root-mounted SPA, follow `references/embedded-go-spa-static-assets.md`. Preserve exact asset paths before applying SPA fallback, use versioned asset names when a CDN may have cached bad responses, verify public JS/CSS bodies and MIME rather than status alone, and use Chromium CDP as a truthful browser-E2E fallback when needed.

For protocol-driven renderers built from custom elements or shadow DOM, follow `references/protocol-renderer-web-component-verification.md`. Verify renderer-owned DOM rather than only the app shell, exercise protocol state transitions, theme through documented CSS custom properties on the surface/custom-element hosts, and use a fresh public screenshot to catch contrast defects that DOM assertions miss. For model-driven A2UI chat backed by a local OpenAI-compatible router, also follow `references/model-driven-a2ui-chat-delivery.md`; it covers bounded model output, React surface-model state pitfalls, exact-domain proxying, CDN cache checks, and live desktop/mobile acceptance.

For Leaflet maps with fragmented tiles, blank gaps, panel overlap, or mobile overflow, follow `references/leaflet-runtime-assets-and-responsive-map-verification.md`. Verify that the stylesheet is actually applied (including SRI and CSS parsing), prefer same-origin vendored runtime assets for small static apps, and leave viewport checks for tile positioning, overflow, drawer state, and polygon navigation.

When approval arrives but the shared production checkout contains unrelated work, follow `references/dirty-production-checkout-handoff.md`: rebase and verify in the clean feature worktree, update the remote production branch from that branch, build deployable artifacts there, and leave the dirty checkout untouched.

## Visual constraints

When asked to preserve the theme, treat tokens, palette, typography, surfaces, radii, shadows, and brand language as fixed. Create novelty through composition, hierarchy, grouping, spacing, responsive placement, and card scale. Add a focused structural or CSS assertion, but keep visual approval pending until the user reviews the rendered preview.

## Pitfalls

- Hard-coding `origin/main` in repositories whose default branch is `master`.
- Stopping because the shared checkout is dirty when an isolated worktree can safely start from the fetched remote ref.
- Building with the production base path and publishing under a preview subpath, which breaks asset URLs.
- Calling HTTP 200 on HTML sufficient; assets and deep-route fallback must also work.
- Claiming browser verification when only build/tests or HTTP probes ran. Report each boundary accurately.
