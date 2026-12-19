# Komuna preview environment (this host)

Concrete values for publishing a Komuna review preview at `/home/ubuntu/projects/komuna`.
Read this instead of re-deriving them; verify before use if the host has changed.

## Deployment facts

- **Previews live on their own subdomain**, `https://dev-komuna-<slug>.ahsanworks.com/`,
  served from `/var/www/html/komuna-previews/<slug>/` by a dedicated vhost
  `/etc/nginx/projects/komuna-<slug>-preview.conf`. Do **not** mount previews under an
  in-app `/previews/<slug>/` path: that forces `sub_filter` asset rewriting, a router
  basename, and leaks the deploy detail into any URL the app renders. The old path
  convention is retired — `/previews/*` on `dev-komuna.ahsanworks.com` returns 410.
- Production SPA document root: `/var/www/html/projects/komuna/` (served by `dev-komuna.ahsanworks.com`, root `/`).
- Production API: systemd `komuna-api.service`, `ExecStart=/home/ubuntu/projects/komuna/api/server`, `EnvironmentFile=.env`, listens `127.0.0.1:8095`.
  `sudo cat /etc/systemd/system/komuna-api.service` for the current unit; read effective env from `sudo -n tr '\0' '\n' < /proc/<PID>/environ`.
- Live DB: `DATABASE_URL=file:/home/ubuntu/projects/komuna/sqlite.db` (the path a `.backup` must target).
- Nginx vhosts: `/etc/nginx/projects/*.conf` (not `sites-enabled`). Always
  `sudo cp` a timestamped `.bak-<slug>-$(date +%Y%m%d%H%M%S)` before editing, then `sudo nginx -t` then `sudo systemctl reload nginx`.
- Preview assets dir: `/var/www/html/komuna-previews/<slug>/` (root-owned; `sudo mkdir`/`cp`/`chown -R ubuntu:ubuntu`).
- TLS: Cloudflare terminates `*.ahsanworks.com`; the origin vhost only needs `listen 80`.

## Steps

```bash
# 1. Port: pick an unused 81xx
ss -ltn | grep -c 8148

# 2. Isolated DB from the live one (never raw cp — WAL)
mkdir -p /tmp/komuna-preview-<slug>
sqlite3 /home/ubuntu/projects/komuna/sqlite.db "VACUUM INTO '/tmp/komuna-preview-<slug>/sqlite.db'"
sqlite3 /tmp/komuna-preview-<slug>/sqlite.db "PRAGMA integrity_check; SELECT COUNT(*) FROM auth_users;"

# 3. Build API from the feature tree
cd api/v1 && go build -o /tmp/komuna-preview-<slug>/server .
cp -r /home/ubuntu/projects/komuna/uploads /tmp/komuna-preview-<slug>/uploads

# 4. Frontend at the subdomain root + deploy
cd apps/web && VITE_BASE=/ npm run build   # NOT `npx vite build` — the tool guard blocks it
grep -o 'src="[^"]*"' dist/index.html     # must be /assets/...
sudo rm -rf /var/www/html/komuna-previews/<slug> && sudo mkdir -p /var/www/html/komuna-previews/<slug>
sudo cp -r dist/* /var/www/html/komuna-previews/<slug>/ && sudo chown -R ubuntu:ubuntu /var/www/html/komuna-previews/<slug>
```

`npx vite build --outDir ...` gets rejected as a long-lived server; use `npm run build` with
`VITE_BASE` set, then copy `dist/`.

## systemd unit (durable API — a chat-owned background process is not a preview)

```ini
[Unit]
Description=Komuna <slug> preview API
After=network.target

[Service]
Type=simple
User=ubuntu
Group=ubuntu
WorkingDirectory=/tmp/komuna-preview-<slug>
Environment=ADDR=127.0.0.1:8148
Environment=SQLITE_DB_PATH=/tmp/komuna-preview-<slug>/sqlite.db
Environment=DATABASE_URL=
Environment=UPLOADS_DIR=/tmp/komuna-preview-<slug>/uploads
Environment=PUBLIC_BASE_URL=https://dev-komuna-<slug>.ahsanworks.com
Environment=WEB_APP_URL=https://dev-komuna-<slug>.ahsanworks.com
Environment=CORS_ORIGINS=https://dev-komuna-<slug>.ahsanworks.com
Environment=ENABLE_XENDIT_STUB_WEBHOOK=true
ExecStart=/tmp/komuna-preview-<slug>/server
Restart=on-failure
RestartSec=3
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
```

`sudo systemctl enable --now komuna-<slug>-preview` (port collisions: `sudo fuser -k 8148/tcp` first).

## Nginx vhost (new file `/etc/nginx/projects/komuna-<slug>-preview.conf`)

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name dev-komuna-<slug>.ahsanworks.com;

    client_max_body_size 6m;
    root /var/www/html/komuna-previews/<slug>;

    location ^~ /api/v1/ {
        proxy_pass http://127.0.0.1:8148/api/v1/;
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

At the subdomain root `__BASENAME__` is `/` — no `sub_filter` and no basename injection, and
`window.location.origin + '/programs/'` is the real shareable address.

## Feature flags — the silent route fallback

`platform_features(key, enabled, updated_at, updated_by)` starts with every non-core surface at
`enabled=0`. A gated route renders the parent tab instead of the requested page, so a broken-looking
feature is often just a disabled flag:

```bash
sqlite3 /tmp/komuna-preview-<slug>/sqlite.db \
  "UPDATE platform_features SET enabled=1 WHERE key='advanced_program_settings';"
```

Gated keys seen here: `analytics`, `audit_log`, `gallery`, `approvals`, `booking_approvals`,
`product_manager_workspace`, `notifications`, `session_templates`, `prototypes`,
`dashboard_redesign_preview`, `discovery_extras`, `subscriptions`, `cancellation_tiers`,
`custom_fields`, `payouts`, `program_invitations`, `advanced_program_settings`.
Catalog lives in `api/v1/features.go`.

## Verification checklist for this vhost

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://dev-komuna-<slug>.ahsanworks.com/
curl -s -o /dev/null -w "%{http_code}\n" https://dev-komuna-<slug>.ahsanworks.com/<deep/route>
curl -s https://dev-komuna-<slug>.ahsanworks.com/api/v1/programs | head -c 80   # JSON, not HTML
```

Then sign in through the real form in the browser (preview-safe account, e.g. a program admin) and
exercise the exact route. Production isolation check:
`curl -s -o /dev/null -w "%{http_code}" https://dev-komuna.ahsanworks.com/<the new production route>`
should stay 404/old while the preview serves the change.

## Gotchas

- Cleanup needs `sudo` for the preview dir, the vhost, and the systemd unit
  (`systemctl disable --now komuna-<slug>-preview`, then remove the unit and `daemon-reload`).
  Leave production assets untouched.
- `apps/web` uses a shadcn migration: `ProgramIdentityFields` renders `Label`/`Input`/`NativeSelect`
  primitives. Re-read the component before patching markup — hand-writing `<label><span>` there
  breaks existing tests.
- Two `commerce_handlers_test.go` failures exist on `master` independent of feature work; reproduce
  on a clean checkout before attributing them to your change.
- The shared checkout is often dirty with `uploads/` files and `api/server.bak-*`; stage explicit
  paths only, never `git add -A`.
