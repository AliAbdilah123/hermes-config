# SPA preview asset provenance

Use for Vite/React previews published on their own subdomain (`dev-<app>-<slug>.<domain>`) while production stays at `/` on its own host. The older in-app `/previews/<slug>/` path is retired (410).

## Build-output reality

Generated `index.html` may reference `/assets/...` or a production-prefixed path such as `/projects/<app>/assets/...`. Inspect `dist/index.html`; do not assume one prefix. The correct fix is `VITE_BASE=/`, not rewriting the prefix to `/previews/<slug>/assets/`.

## Publication pattern

The preview vhost sets `root` at the preview assets, `try_files $uri $uri/ /index.html`, `/api/v1/` proxied to the candidate API port, and `/uploads/` aliased to the preview uploads directory. No asset rewriting, basename, or API-base injection is needed at the subdomain root. If the preview points to a live API, label that clearly and avoid destructive QA.

## Independent gates

1. Preview root and every required deep route return HTTP 200 from the preview vhost.
2. Returned HTML references root-relative `/assets/...` rather than production-prefixed assets.
3. The main JS/CSS assets return HTTP 200 with their real MIME types.
4. `/api/v1/` returns JSON from the candidate API, not SPA HTML.
5. Production and preview HTML reference distinct main bundle URLs, proving production remains unchanged.
6. Browser-check rendering and console when available. If unavailable, report only HTTP/deep-route/asset evidence; do not claim visual or console verification.

## Pitfall

A preview deep route can return HTTP 200 while its HTML still points to production assets. Deep-route status and asset provenance are separate verification gates.
