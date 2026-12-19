# Deploy base leaking into user-facing URLs

Use this when a UI renders an address, share link, embed URL, canonical link, or
webhook/return URL that users will copy — and the value is wrong (or differs)
between production and a subpath preview.

## Failure pattern

The address is built from the bundler base, which is a *deploy* detail:

```ts
const prefix = `${location.origin}${import.meta.env.BASE_URL}/programs/`
```

- Preview build (`VITE_BASE=/previews/<slug>/`) renders
  `https://host/previews/<slug>/programs/...`
- Production build (`base: '/projects/<app>/'`) renders
  `https://host/projects/<app>/programs/...`

Both are wrong for a *public* address. The user sees the preview segment and
asks "why does it have `/previews/<slug>`?", which is the symptom that the URL
was derived from deployment topology instead of the public contract.

(The `/previews/<slug>/` path convention itself is now retired — previews get
their own `dev-<app>-<slug>` subdomain. The underlying bug class still applies
to any deployment prefix, so the rule below stands.)

## Rule

Two different bases, never one:

| Purpose | Base |
|---|---|
| Generated asset URLs, router basename, SPA-internal API calls | bundler base (`BASE_URL` / `__BASENAME__`) |
| Addresses shown to users, share/canonical/OG URLs, provider return URLs | public origin only |

```ts
// Public address: origin only, no deploy prefix.
const PUBLIC_URL_PREFIX = `${location.origin}/programs/`
```

If a real deployment genuinely mounts the app under a public subpath, that
subpath belongs in server/prod config exposed as an explicit public-base env
var — not inferred from the asset base.

## Detection

- Grep the changed component for `BASE_URL`, `__BASENAME__`, `baseURI` and ask
  of each hit: is this for loading an asset, or for a string a human copies?
- In a subpath preview, read the rendered text node, not just the input value.
  The value can be correct while the displayed prefix is wrong.
- Assert the full expected string in the test, so a doubled or prefixed path
  fails loudly (`/programs/programs/`, `/previews/x/programs/`).

## Verification

Confirm on the public preview URL that the shown address has no `previews/`,
no `projects/`, and no duplicated path segment; the same string must be what
production would print. Unit-test the exact expected URL rather than a
computed expectation — a computed test re-derives the bug and passes.
