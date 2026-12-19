# SPA preview entry contract

Use this when publishing an isolated SPA preview on its own subdomain
(`dev-<app>-<slug>.<domain>`). In-app path previews (`/previews/<slug>/`) are retired.

## Pre-browser gate

1. Build at the subdomain root: `VITE_BASE=/`, so the entry HTML references `/assets/...`.
2. Fetch the public entry HTML and inspect the emitted JS/CSS URLs. HTTP 200 on the entry document is insufficient.
3. Probe each entry asset at the URL the browser will resolve and require the correct MIME type.
4. If client requests are root-relative (`/api/...`), the preview vhost proxies `/api/v1/` to the isolated preview API port — no client-side base injection is needed.
5. Confirm the served HTML has no `__BASENAME__`/`__API_BASE__` injection and no `/previews/` prefix. If a `sub_filter` is rewriting asset URLs, the preview is on the retired path convention.
6. Only then launch browser E2E. If the first expected UI control never appears, inspect entry assets, API routing, DOM, and console before weakening locators.
