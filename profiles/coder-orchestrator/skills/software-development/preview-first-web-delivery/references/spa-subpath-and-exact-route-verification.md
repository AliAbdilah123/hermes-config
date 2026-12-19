# SPA preview routing and exact-route verification

Use this when publishing an isolated SPA preview. **Previews get their own subdomain**
(`dev-<app>-<slug>.<domain>`), not an in-app path prefix such as `/previews/<slug>/`.
A path prefix forces asset rewriting plus a router basename and leaks the deploy detail
into every URL the app renders (e.g. a "public address" field showing `/previews/x/programs/`).

## Routing contract

A copied build directory is not enough. The preview needs all three layers aligned:

1. Build asset base is `/` (`VITE_BASE=/`), so `dist/index.html` references `/assets/...`.
2. The client router basename is `/` — resolved from the subdomain root, no `__BASENAME__` injection.
3. The web server has a vhost for the preview hostname with `root` at the preview assets,
   its own SPA fallback to that preview's `index.html`, a `/api/v1/` proxy to the preview API
   port, and an `/uploads/` alias.

Without (3), asset probes may return 200 while React renders `Page not found`, or the
production SPA fallback may silently answer the preview URL.

## Verification contract

Verify in increasing strength:

1. Root preview HTML is served by the preview vhost (check a preview-only marker, not just 200).
2. Hashed JS/CSS URLs are root-relative `/assets/...` and return correct MIME types.
3. A deep route returns the preview HTML, not the production bundle.
4. `/api/v1/...` returns JSON from the isolated preview API, not SPA HTML.
5. Real browser: sign in through the form, reach the exact feature route, assert required
   content is present and `Page not found` plus console errors are absent.
6. Production still serves its original artifact hash and behavior.

## Retired convention

`/previews/<slug>/` paths on the app's main hostname are retired and return 410. If you find
`sub_filter 'src="/assets/'`, `window.__BASENAME__="/previews/...`, or a `VITE_BASE=/previews/...`
build in a repo, migrate it to a subdomain vhost instead of extending it.
