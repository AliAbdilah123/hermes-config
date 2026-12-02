# Next.js + Supabase preview behind systemd and nginx

Use this recipe when publishing a durable preview of a Next.js application that uses Supabase browser/server clients.

## Configuration discovery

1. Inspect the Supabase client modules before choosing environment names. Repositories may expect `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, not the older `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Treat `NEXT_PUBLIC_*` values as build-time inputs. Supply the exact public URL/key names to `next build`, then provide them to the runtime service as well for server-rendered and middleware paths.
3. A Supabase publishable key is intentionally public. If deployment configuration is absent but an authorized production site exists, its public JS can confirm the project URL and publishable key. Never recover or expose service-role keys this way.
4. Keep privileged values such as `SUPABASE_SERVICE_ROLE_KEY`, cron secrets, provider tokens, and admin credentials out of public bundles and user-facing output. If those are required for specific API routes, obtain them from an approved secret source rather than guessing.

## Durable runtime

Use a dedicated systemd unit on a unique loopback port. Before choosing `ExecStart`, compare interactive and system Node versions:

```sh
command -v node; node -v
command -v npm; npm -v
```

Systemd does not inherit the interactive shell's PATH. Point `ExecStart` at the known compatible npm binary and set a minimal explicit PATH containing its matching Node binary. Verify the child process, not just systemd's wrapper, is listening.

Minimal shape:

```ini
[Service]
User=ubuntu
WorkingDirectory=/path/to/repo
Environment=NODE_ENV=production
Environment=PORT=8144
Environment=HOSTNAME=127.0.0.1
Environment=PATH=/home/ubuntu/.local/bin:/usr/local/bin:/usr/bin
Environment=NEXT_PUBLIC_SUPABASE_URL=https://PROJECT.supabase.co
Environment=NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=PUBLIC_KEY
ExecStart=/home/ubuntu/.local/bin/npm start
Restart=always
RestartSec=3
```

## Routing and verification

1. Proxy the exact hostname through nginx to the unique port; preserve `Host`, forwarding headers, and WebSocket upgrade headers.
2. Run `nginx -t` before reload.
3. Verify in order: direct loopback app, nginx with the hostname header, then the public HTTPS hostname through the CDN.
4. Check service activity, listening socket, root redirect, login page, password-reset/callback routes, and stable page markers.
5. A public HTTP 200 is transport evidence only. Authentication remains unverified until a real session round trip succeeds.
6. OAuth on a new hostname needs that hostname's callback (for example `https://dev-example.test/auth/callback`) allowlisted in both Supabase redirect URLs and the OAuth provider configuration.
7. Record the exact deployed branch/commit and prove the corresponding remote ref matches. Do not merge or deploy to production merely to create a review preview.

## Common diagnosis order

- Service restart loop immediately: inspect journal and compare Node versions/PATH.
- App listens but routes return 500: inspect journal, then confirm exact environment variable names in client, server, and middleware modules; rebuild after correcting public build-time variables.
- Loopback works but public CDN returns 502: verify nginx hostname routing and upstream socket before changing application code.
