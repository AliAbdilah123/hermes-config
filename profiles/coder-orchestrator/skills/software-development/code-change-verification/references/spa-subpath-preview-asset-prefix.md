# SPA preview asset-prefix verification

Previews are published on their own subdomain (`dev-<app>-<slug>.<domain>`), not under an
in-app path. The old `/previews/<slug>/` convention is retired.

1. Inspect the built `dist/index.html` before writing nginx rules.
2. Record the exact emitted asset prefix. It may already be production-prefixed (for example `/projects/<app>/assets/...`) rather than `/assets/...`.
3. Build with `VITE_BASE=/` so the emitted prefix is root-relative. Do **not** rewrite the production prefix to `/previews/<slug>/assets/...` — that convention is gone, and a `sub_filter` rewrite is a symptom of an un-migrated preview.
4. Fetch the public preview HTML and assert its script and stylesheet URLs are root-relative `/assets/...`.
5. Probe every referenced JS/CSS asset for HTTP 200 and the correct MIME type.
6. Fetch a deep preview route and assert it returns preview HTML, not production fallback HTML.
7. Compare the production HTML asset hash before and after publishing to prove production stayed unchanged.

A successful build and HTTP 200 on the preview root are insufficient; the public HTML must reference the preview bundle itself.
