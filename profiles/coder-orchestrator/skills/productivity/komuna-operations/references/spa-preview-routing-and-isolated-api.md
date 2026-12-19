# SPA Preview Routing and Isolated API Verification

Use for Komuna previews, especially when a frontend change depends on unapproved backend behavior.

Previews get their **own subdomain**: `https://dev-komuna-<slug>.ahsanworks.com/` served from
`/var/www/html/komuna-previews/<slug>/`. The older in-app `/previews/<slug>/` path convention is
retired (410 on `dev-komuna.ahsanworks.com`) — a path prefix forces `sub_filter` asset rewriting
plus a router basename, and leaks the deploy path into user-facing URLs.

## A `200` SPA shell is not proof

An SPA fallback can return HTTP 200 while React renders its internal Not Found page. Verify all layers:

1. The preview root and a real deep route (for example `/platform`) both resolve to the preview `index.html`, not production fallback.
2. Served HTML has no `__BASENAME__`/`__API_BASE__` injection and no `/previews/` prefix — the subdomain root is the base.
3. Deep-route HTML references root-relative `/assets/...`.
4. The served feature chunk contains a deterministic marker from the requested feature.
5. The rendered page or a reviewer confirms the intended UI state.

A root URL may look correct only because the preview directory physically contains `index.html`; always probe a deep route.

## Nginx pattern (`/etc/nginx/projects/komuna-<slug>-preview.conf`)

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name dev-komuna-<slug>.ahsanworks.com;

    client_max_body_size 6m;
    root /var/www/html/komuna-previews/<slug>;

    location ^~ /api/v1/ {
        proxy_pass http://127.0.0.1:<port>/api/v1/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location ^~ /uploads/ {
        alias /tmp/komuna-preview-<slug>/uploads/;
        expires 7d;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Back up config, run `nginx -t`, reload, and inspect the public HTML. Duplicate-MIME warnings are not
failures when syntax validation explicitly succeeds.

## Durable preview API

A chat-owned background process is not a preview. Create a systemd unit
(`komuna-<slug>-preview.service`) with the isolated DB/uploads, preview-aware
`PUBLIC_BASE_URL`/`WEB_APP_URL`/`CORS_ORIGINS`, and `Restart=on-failure`.

1. Snapshot live SQLite safely with `.backup`/`VACUUM INTO`; never raw-copy a live DB/WAL set.
2. Build the feature API from the isolated worktree.
3. Run it on an unused loopback port against the snapshot (`sudo fuser -k <port>/tcp` if the port is taken).
4. Verify health, auth, and exact response shape against `https://dev-komuna-<slug>.ahsanworks.com/api/v1/...`. A snapshot may preserve sessions while isolating writes from production.
5. Label it snapshot-backed and temporary. Production stays unchanged until approval.

## Verification and continuity

- Compare aggregate and collection values (such as `total_programs` and `programs.length`) rather than checking HTTP status alone.
- Asset/API success is a boundary check, not rendered-behavior proof.
- If browser automation is unavailable, use deterministic route, bundle-identity, feature-marker, and authenticated API assertions, then ask the reviewer to confirm rendering. Never claim visual verification.
- If a model/tool turn is interrupted, acknowledge briefly and immediately resume pending work. Do not let a progress update become an accidental stopping point; continue until the promised preview or a genuine decision/blocker.
