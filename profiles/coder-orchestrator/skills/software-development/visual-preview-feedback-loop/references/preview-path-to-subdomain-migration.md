# Migrating previews from an in-app path to a per-task subdomain

Use when a host serves previews as an app path (`/previews/<slug>/` on the production
hostname) and the rule is that parallel work gets a **subdomain** instead. Also use it
before publishing any new preview if you are tempted to copy an existing
`/previews/<slug>/` nginx block.

## Why the path convention is the wrong default

A path-mounted preview needs three coordinated hacks that a subdomain root does not:

- `VITE_BASE=/previews/<slug>/` so asset URLs resolve,
- `sub_filter` rewriting because the artifact may already carry a production asset prefix,
- `window.__BASENAME__` injection plus a preview-scoped API base.

Every one of them is deploy topology leaking into the app, and the failure mode is
user-visible: a "public address" field or share link renders
`https://host/previews/<slug>/programs/...`. The reviewer's complaint — *"why does it
have `/previews/...`?"* — is the signal that the address was derived from the asset base.

## Check the wildcard certificate before promising a subdomain

Single-label subdomains are usually covered even when no per-preview cert exists:

```sh
sudo -n certbot certificates | grep -i "Domains.*\*"        # wildcard cert present?
curl -sv https://<task>.<app-host>/ 2>&1 | grep -i "subject\|subjectAltName\|verify ok"
```

If the public host sits behind a CDN with a wildcard edge certificate, the origin vhost
needs **only `listen 80`** — CDN terminates TLS. A port-80-only vhost on an HTTPS hostname
returning 200 confirms this. Do not copy the production vhost's 443/letsencrypt block.

## Migration sequence

1. **New vhost, do not edit the shared one first.** Create
   `/etc/nginx/projects/<app>-<task>-preview.conf`:

   ```nginx
   server {
       listen 80;
       listen [::]:80;
       server_name dev-<app>-<task>.<domain>;
       client_max_body_size 6m;
       root /var/www/html/<app>-previews/<task>;

       location ^~ /api/v1/ { proxy_pass http://127.0.0.1:<port>/api/v1/; ... }
       location ^~ /uploads/ { alias /tmp/<app>-preview-<task>/uploads/; }
       location / { try_files $uri $uri/ /index.html; }
   }
   ```

   Place the API proxy and uploads alias **before** `location /`, or the SPA fallback
   answers API calls with `index.html` and 200s them.

2. **Rebuild at the subdomain root.** `VITE_BASE=/ npm run build`, then confirm
   `dist/index.html` emits `/assets/...`. An artifact still emitting
   `/previews/<slug>/assets/` or `/projects/<app>/assets/` means the base did not take.

3. **Run the preview API as a systemd unit**, not a chat-owned background process, so the
   review URL survives the session. Point `PUBLIC_BASE_URL`, `WEB_APP_URL`, and
   `CORS_ORIGINS` at the new subdomain — checkout returns and emails built from the old
   base silently target the wrong host.

4. **Retire the old path loudly.** Delete the `/previews/<slug>/` blocks from the shared
   vhost and replace them with an explicit rejection so nothing silently falls through to
   the production SPA:

   ```nginx
   location = /previews { return 410; }
   location ^~ /previews/ { return 410; }
   ```

   Without this, `https://prod-host/previews/<slug>/` keeps returning the production shell
   with 200 and looks like a working preview of the wrong thing.

5. **Back up, validate, reload.** `sudo cp <conf> <conf>.bak-<task>-$(date +%Y%m%d%H%M%S)`,
   `sudo nginx -t`, `sudo systemctl reload nginx`. Then prove: preview root 200 text/html,
   deep route 200 text/html, `/api/v1/...` 200 application/json, old path 410, production
   asset hash unchanged.

## Port already in use when starting the unit

`systemctl status` shows a restart loop with `bind: address already in use` and
`Restart=on-failure` counter climbing, because an earlier ad-hoc process still owns the
port. `pkill -f <workdir>` may leave it alive. Kill by port and restart:

```sh
ss -lptn 'sport = :<port>'
sudo -n fuser -k <port>/tcp
sudo -n systemctl restart <app>-<task>-preview
```

Verify with `systemctl is-active` plus a local health curl, not the restart log alone.

## Retiring a convention means sweeping the skill library

The path convention was documented in ~13 skill and reference files, and a future session
that reads any one of them re-derives the retired layout. After the infra change:

```sh
cd <skills-root> && grep -rn "previews/<slug>\|VITE_BASE=/previews" --include=*.md . | grep -v .archive
```

Rewrite each hit to the subdomain form and mark the old one retired with its status code.
Keep the *underlying* lessons that are still true (e.g. "never derive a user-facing URL
from the bundler base") and only drop the obsolete mechanism.

## Verify state with the DOM, not the screenshot

After the migration a vision pass claimed the slug "does not track the name" because a
deliberately custom slug survived a rename — correct behaviour read as a bug. Before
changing code in response to a screenshot critique, settle state questions from the DOM:

```js
JSON.stringify({ name: <name input>.value, slug: <slug input>.value })
```

Screenshots remain authoritative for aesthetics and for effects no computed style captures.
