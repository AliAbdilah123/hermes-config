# Hardening a server-side URL probe (SSRF)

Use when an application feature makes the *server* fetch a URL the user can influence —
"Test connection" buttons, webhook validation, image/URL import, provider health checks.

## The finding

A "test connection" endpoint that does `HEAD` on a stored base URL is a server-side
request forgery primitive with a denial-of-service garnish: the caller picks the
destination and learns from the response whether it was reachable, how fast, and
roughly what status it returned. Stored values that persist across requests turn a
one-off probe into a repeatable scan.

Typical evidence to capture before fixing:

```sh
# value is accepted unvalidated
curl -sS -X PUT $APP/api/settings -H 'Content-Type: application/json' \
  -d '{"ai.base_url":"http://169.254.169.254/latest/meta-data/"}'
# and the server dutifully reaches for it
curl -sS -X POST $APP/api/settings/test
```

## The fix (stdlib only)

Validate **before** constructing the request. Reject anything that is not an
explicitly public http(s) destination:

```go
func validateProbeURL(raw string) error {
	u, err := url.Parse(raw)
	if err != nil {
		return err
	}
	if (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" {
		return fmt.Errorf("invalid URL")
	}
	host := strings.ToLower(strings.TrimSuffix(u.Hostname(), "."))
	if host == "localhost" || host == "metadata.google.internal" {
		return fmt.Errorf("blocked host")
	}
	if ip := net.ParseIP(host); ip != nil {
		if ip.IsLoopback() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() ||
			ip.IsUnspecified() || ip.IsPrivate() {
			return fmt.Errorf("blocked address")
		}
	}
	return nil
}
```

Notes that matter:

- Trailing-dot hosts (`localhost.`) and IPv6 literals bypass naive string checks — use
  `url.Parse` + `Hostname()` + `net.ParseIP`, not `strings.Contains`.
- `IsLinkLocalUnicast` covers `169.254.0.0/16`, which is the cloud metadata path.
- Literal-IP checks do **not** stop DNS rebinding to a private address. If that threat
  is in scope, resolve the name, check every returned IP, and pin the connection to the
  validated IP. Say explicitly which level you implemented — "blocks literal private
  addresses, not DNS rebinding" is an honest, useful boundary.
- Return the endpoint's existing failure shape (e.g. `"<key> is invalid"`) rather than
  a new error type, so the UI needs no change.

## The catch that breaks deployments: operator config may be local

Applying the guard to *all* resolved values broke a live deployment, because the app's
own upstream was `http://127.0.0.1:<port>`. A guard that blocks loopback is correct for
untrusted input and wrong for operator-supplied environment config.

Distinguish provenance:

```go
raw, _ := store.SettingValue(ctx, key)
fromStore := strings.TrimSpace(raw) != ""
if !fromStore {
	raw = os.Getenv(envKeyFor[key])   // operator control, may legitimately be local
}
...
// Stored values are untrusted (settable via API); env values are operator config.
if fromStore && validateProbeURL(raw) != nil {
	failures = append(failures, key+" is invalid")
	continue
}
```

**Always test the guard against the live configuration before deploying it.** Read the
actual env/service config and check the host it points at. Deploying first and
discovering the probe now fails against your own backend is the avoidable version of
this bug.

## Verification

- Unset/new public URL → still `ok: true`.
- Stored private/metadata URL → rejected with the existing failure shape, `ok: false`.
- Env-configured loopback URL → still `ok: true`.
- Restore whatever live value you mutated during testing, and confirm the restore.

```sh
curl -sS -X PUT $APP/api/settings -H 'Content-Type: application/json' \
  -d '{"ai.base_url":"http://169.254.169.254/latest/meta-data/"}'   # stored
curl -sS -X POST $APP/api/settings/test    # {"error":"ai.base_url is invalid","ok":false}
curl -sS -X PUT $APP/api/settings -H 'Content-Type: application/json' \
  -d '{"ai.base_url":"https://api.openai.com/v1"}'                  # restored
curl -sS -X POST $APP/api/settings/test    # {"latency_ms":215,"ok":true}
```

## Related angle: an unauthenticated settings API

If `/api/settings` answers `200` to an anonymous caller, the SSRF guard is the only
thing standing between a stranger and the server's network position — and they can also
rewrite credentials. Note that as pre-existing severity when it is pre-existing, and do
not let fixing the probe create the impression the surface is now safe:

```sh
curl -sS -o /dev/null -w '%{http_code}\n' $APP/api/settings   # 200 = no auth
```
