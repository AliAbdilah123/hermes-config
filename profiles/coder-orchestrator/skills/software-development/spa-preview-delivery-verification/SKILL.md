---
name: spa-preview-delivery-verification
description: Publish and verify isolated SPA previews on dedicated subdomains without false-positive HTTP checks, production fallback leaks, router-basename errors, or untested feature routes.
version: 1.0.0
---

# SPA Preview Delivery Verification

Use this skill when publishing or validating a React/Vue/Svelte/other client-routed SPA preview. Previews get their **own subdomain** (`dev-<app>-<slug>.<domain>`), not an in-app path prefix such as `/previews/<slug>/` — that convention is retired (it returns 410 on the app host) because a path prefix forces asset rewriting plus a router basename and leaks the deploy detail into user-facing URLs.

## Core rule

A preview is not working merely because its URL returns HTTP 200. A production SPA fallback can return production `index.html` for an unknown preview path, and an asset URL can return HTML with status 200. The only acceptable proof combines route configuration, asset MIME checks, and real-browser rendering of the exact affected feature route.

## Workflow

1. **Isolate the artifact**
   - Build into or copy to a preview-only directory.
   - Do not overwrite production files.
   - Record production asset hashes before and after when production and preview share a host.

2. **Build at the subdomain root**
   - Set the bundler base to `/` (`VITE_BASE=/`).
   - Confirm generated HTML references root-relative `/assets/...`.
   - Do not inject `__BASENAME__`/`__API_BASE__` — the subdomain root is the base.

3. **Give the preview its own web-server vhost**
   - New file `/etc/nginx/projects/<app>-<slug>-preview.conf` with `server_name dev-<app>-<slug>.<domain>`.
   - `root` at the preview directory; SPA `try_files $uri $uri/ /index.html`.
   - A more-specific `location ^~ /api/v1/` proxy to the isolated preview API port before the SPA fallback. Without it, the SPA fallback returns `index.html` with HTTP 200 for API/session requests and silently redirects authenticated checks to sign-in.
   - An `location ^~ /uploads/` alias to the preview uploads directory.
   - Validate configuration before reload. TLS is terminated at the CDN/wildcard; the origin vhost only needs `listen 80`.

4. **Run the preview API as a durable service**
   - A systemd unit (not a chat-owned background process), unique loopback port, isolated DB and uploads paths, preview-aware `PUBLIC_BASE_URL`/`WEB_APP_URL`/`CORS_ORIGINS`.
   - Kill any existing listener on the port before starting (`sudo fuser -k <port>/tcp`).

5. **Verify transport deterministically after publishing**
   - Treat build + copy + verification as one transaction; pre-copy checks do not prove the public artifact.
   - Re-probe root, deep route, emitted assets, and API immediately before telling the user the preview is ready; files or ad-hoc processes can disappear after an earlier successful check.
   - If the user reports a blank page, `500`, or missing preview, restore/rebuild and reverify it proactively after identifying the cause—do not stop at an explanation.
   - Preview root: HTML 200. Fetch the public HTML and extract the asset URLs it actually emits.
   - Actual hashed JS: JavaScript MIME, not HTML.
   - Actual hashed CSS: CSS MIME.
   - Real application deep route: preview HTML 200 (from the preview vhost, not production fallback).
   - API health path and one feature API path: expected API response/auth behavior, not SPA HTML or `502`.
   - Ensure the isolated API is supervised or otherwise demonstrably remains listening throughout the review period; an expired ad-hoc process makes the preview incomplete.
   - Treat HTTP 200 on an unknown SPA route only as fallback-routing proof, never application-route proof.

6. **Verify rendering in a real browser**
   - Open the same source-derived public route at desktop and mobile widths.
   - Assert route-specific application text is present.
   - Assert `Page not found` and equivalent error-page text are absent.
   - Check uncaught exceptions and relevant console errors.
   - If the primary browser harness cannot launch, use an already-installed browser executable in native headless mode (`--dump-dom`, `--screenshot`, and captured stderr) rather than downgrading to HTTP-only verification.

7. **Verify the requested feature, not merely the homepage**
   - For authenticated work, establish a suitable test session or fixture.
   - If the preview uses an isolated database cloned from a live SQLite application, create it with SQLite's `.backup`/backup API rather than copying an arbitrary nearby `.db` file. Confirm the copy contains the real authentication tables and a plausible account count before starting the preview API.
   - Exercise authentication through the **public preview API path**, not localhost: sign up or use a dedicated review account, capture `Set-Cookie`, call the session endpoint with that cookie, sign out, sign back in, and confirm the protected preview route renders. A login form rendering is not authentication verification.
   - Keep viewport checks in one authenticated browser context, or explicitly import the same storage state into each context. A fresh context per viewport silently discards session cookies and can capture the login screen mid-reload. Confirm the session endpoint returns 200 before starting the viewport matrix, then assert an authenticated-shell marker at every size.
   - Navigate to the exact changed tab/page.
   - Reproduce the original payload shape, including nullable collections and empty states.
   - Exercise the interaction and assert the original error is absent.
   - For layout/theme changes, inspect the rendered hierarchy at multiple widths; source-code ownership alone is not proof.

8. **Report evidence precisely and preserve continuity**
   - State which exact routes, interactions, payload cases, and viewport sizes were exercised.
   - Distinguish routing smoke tests from feature verification.
   - Do not describe the preview as approved or production-ready until the affected feature route passes.
   - Never imply that verification is still running after the browser/process has stopped. If work is paused, say it is paused and resume it immediately when asked; use a tracked background process with completion notification for genuinely ongoing checks.

## Required regression fixtures

When the bug is collection-related, include explicit fixtures for:

- field omitted;
- field set to `null`;
- empty array;
- populated array.

Normalize data at the API/client boundary where practical; still test every downstream `.filter`, `.map`, `.length`, and iteration path implicated by the original stack trace.

## Review-artifact publication checks

For standalone review HTML published through an `/prd/` or similar alias, HTTP 200 is insufficient. Verify the exact response body contains the artifact title and a stable content marker; an SPA shell can return 200 while silently replacing the requested document. Check both localhost and the public hostname, including HTTPS. Inspect the active hostname-specific server block: an alias in another virtual host does not apply to the requested domain. If the public body is the SPA shell, classify the artifact as unpublished/blocked and do not report the public link as verified. If the alias is correct locally but wrong publicly, investigate vhost selection, proxy/CDN behavior, and cache headers before changing application code.

## Pitfalls

- `curl -I` proves transport status, not application identity.
- Root-relative assets can silently hit production routes when a preview shares the production hostname — which is why previews belong on their own subdomain.
- Correct asset MIME types do not prove the preview vhost (rather than production) served the document; assert a preview-only marker.
- Reviving the retired `/previews/<slug>/` path convention: it needs `sub_filter` rewriting, a basename, and a preview-prefixed API base, and it leaks the deploy path into user-facing URLs. Use a subdomain vhost.
- A working homepage does not prove an authenticated dashboard tab works.
- Do not derive human-facing URLs (share links, canonical addresses, provider
  return URLs) from the bundler base. `import.meta.env.BASE_URL` carries the
  deploy path, so a subpath preview renders `/previews/<slug>/...` and
  production renders `/projects/<app>/...` in what is supposed to be a public
  address. See `references/deploy-base-leaks-into-user-facing-urls.md`.
- When asserting an address in tests, assert the literal expected string. A test
  that computes the expectation from `BASE_URL` re-derives the bug and passes
  while the UI is wrong.
- Finding theme tokens in a shared shell does not prove the visible theme begins above the tabs.
- Fixing one nullable field does not prove adjacent nullable collections are safe.
- Do not publish a review link—or claim it is published, ready, or done—before post-publish asset/API probes and browser rendering of the exact URL pass; build success and successful file copy are not completion evidence, and repeated broken links destroy trust.

## Supporting detail

For auth/provider failures where local env, generated artifacts, Worker secrets, and live behavior may differ, use `references/framework-env-and-deployment-boundaries.md`; it covers framework-specific env prefixes, build-root discovery, safe provider comparison, and evidence boundaries.

See `references/subpath-spa-proof-checklist.md` for a concise reusable verification checklist and evidence format.

For an address, share link, or canonical URL that visibly carries the preview or
project subpath in a subpath deployment, use
`references/deploy-base-leaks-into-user-facing-urls.md`.

For a root-mounted SPA whose assets all return `200` but whose client router reports a valid route as not found after a legacy subpath deployment, use `references/root-mounted-spa-stale-base-build.md`; it covers stale compiled base/route metadata, clean artifact rebuilds, and browser-console verification.

When a root-mounted project domain is internally bridged to a legacy `/projects/<slug>/` deployment, do not treat Nginx `sub_filter` output as proof that the source build base is correct. HTML rewriting can make emitted asset URLs look root-relative while `import.meta.env.BASE_URL`, API helpers, router basenames, and test mocks still retain the legacy prefix. Inspect the source bundler base and compiled JS, then rebuild with `base: '/'` when the public contract is root-mounted. Remove test-only prefix stripping so tests assert the real public URL contract. After deployment, verify fresh public HTML emits root assets, JS/CSS have correct MIME types, an unauthenticated API route reaches the API and returns its expected auth response rather than SPA HTML, and desktop/mobile browser DOM contains a route-specific marker with no uncaught errors.

For cached media that exists but disappears on nested detail routes, use `references/detail-media-route-drift.md`; it covers `document.baseURI` drift, SPA-fallback false positives, the minimal route fix, and owner-scoped verification limits.

For SQLite-backed payment approval previews, also use `references/payment-approval-preview-checklist.md`; it covers baseline classification, single-connection query safety, authenticated receipt blobs, transaction invariants, atomic ordering, and two-role public E2E.
