# Systemd provider environment verification

Compact pattern for a server-rendered app whose provider settings live in an `EnvironmentFile=`.

```bash
systemctl cat APP.service --no-pager
systemctl status APP.service --no-pager

# Report names/presence only; do not print values.
python3 - <<'PY'
from pathlib import Path
p = Path('/path/to/.env')
keys = {line.split('=', 1)[0].strip() for line in p.read_text().splitlines()
        if '=' in line and not line.lstrip().startswith('#')}
for key in ('PROVIDER_BASE_URL', 'PROVIDER_API_KEY', 'PROVIDER_PROFILE_ID'):
    print(key, 'set' if key in keys else 'missing')
PY

sudo -n systemctl restart APP.service
sleep 2
systemctl is-active APP.service
systemctl status APP.service --no-pager

pid=$(systemctl show -p MainPID --value APP.service)
tr '\0' '\n' </proc/$pid/environ \
  | cut -d= -f1 \
  | grep -E '^PROVIDER_(BASE_URL|API_KEY|PROFILE_ID)$' \
  | sort
```

Then use a short script to call a safe provider settings/read endpoint. Keep output to:

- HTTP status;
- configured profile matches returned profile: true/false;
- provider paired/connected: true/false;
- non-sensitive item count.

Finally probe the exact public preview/production URL. Accept expected auth redirects as healthy and distinguish the target from any cloud deployment sharing the same repository.
