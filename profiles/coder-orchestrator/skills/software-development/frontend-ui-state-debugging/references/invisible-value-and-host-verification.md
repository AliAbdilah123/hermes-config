# Invisible values, and verifying you are on the right host

Session evidence from BranchLog (`goal-guide`) — "the gauge above now don't show any number",
reported from an Android screenshot at `guide.ahsanworks.com`.

## Symptom shape

Screenshot: header box renders `/16` on line 1, `logged` on line 2. The numerator area is blank
white — no glyph, no faint digit. Every other number on the page (card scores `0/1`, `2/6`) renders
normally.

Two separate facts had to be established before touching code:

1. The value **was** in the DOM (`aria-label="12/15 logged"`, `<span>` textContent `12`).
2. Its computed colour equalled the card's background.

## Probe that settles absent-vs-invisible

```js
const p = document.querySelector('[role=progressbar]');
const s = p.querySelector('span[aria-hidden]');
const n = s.firstElementChild;
JSON.stringify({
  label: p.getAttribute('aria-label'),
  text: s.textContent,          // "12/15 logged"  → rendered, not missing
  numText: n.textContent,       // "12"
  color: getComputedStyle(n).color,   // rgb(255,255,255)  ← suspect
  bg: getComputedStyle(p).backgroundColor, // rgb(255,255,255)  ← same
  html: n.outerHTML,            // reveals the offending class
});
```

`html` is what names the cause: `class="inline-block tracking-wider tabular-nums dark:text-white text-foreground"`.

## The cause

`NumberTicker` (MagicUI, vendored) shipped with
`"inline-block tracking-wider text-black tabular-nums dark:text-white"`.
Tailwind's `dark:` variant compiles to `@media (prefers-color-scheme: dark)` — the **OS** setting.
The app's dark mode is `[data-theme=dark]` on `<html>`. Two independent mechanisms:

| | OS light | OS dark |
|---|---|---|
| app light | ok (black) | **white on white** |
| app dark | black on dark (bad) | ok |

The user's phone was in OS dark mode with the app in light theme — the bottom-right cell.

## Deterministic reproduction (no need to guess device settings)

```js
const b = await chromium.launch({ executablePath: '<ms-playwright>/chromium-1234/chrome-linux/chrome' });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2,
                                 colorScheme: 'dark',   // ← OS dark
                                 userAgent: 'Mozilla/5.0 (Linux; Android 10; K) ... Mobile Safari/537.36' });
const page = await ctx.newPage();
await page.goto(BASE + '/today');
await page.waitForSelector('[role=progressbar]');
// assert color !== card bg, in BOTH colorScheme: 'light' and 'dark'
```

## Fix

```diff
- "inline-block tracking-wider text-black tabular-nums dark:text-white",
+ "inline-block tracking-wider tabular-nums",
```

Call sites already pass `text-foreground`, so it now follows the app theme. Assert the *class* is
gone so the test survives palette changes:

```js
expect(progress.querySelector('[class*="dark:"]')).not.toBeInTheDocument();
```

Related registry offenders in the same repo: `dock.tsx` (`dark:bg-black`),
`magic-card.tsx` (`dark:mix-blend-screen`).

## Minting a session to query the API without the browser

Server stores `sha256(token)`, cookie `gg_session`, `HttpOnly; Secure`. Insert, curl, delete:

```python
import sqlite3, secrets, hashlib, datetime
tok = secrets.token_urlsafe(32)
h = hashlib.sha256(tok.encode()).hexdigest()
now = datetime.datetime.now(datetime.timezone.utc)
exp = (now + datetime.timedelta(hours=2)).isoformat().replace('+00:00', 'Z')
c = sqlite3.connect('data/app.sqlite')
uid = c.execute("select id from users where email=?", (OWNER,)).fetchone()[0]
c.execute("insert into sessions values (?,?,?,?)", (h, uid, exp, now.isoformat().replace('+00:00','Z')))
c.commit(); print(tok)
```

Then `curl -H 'Cookie: gg_session=<tok>' ...` or `ctx.addCookies([...])` in Playwright for a real
logged-in render. **Delete the row and any throwaway users you registered afterwards** — registration
pollutes the owner's DB with `e2e-*` accounts (this project already had ~20 lying around).

## The URL in the screenshot was not the deployed host

Browser bar said `guide.ahsanworks.com`; nginx only had a vhost for `dev-goal-guide.ahsanworks.com`.
`guide.` resolved (wildcard/Cloudflare) but fell through to the default server: `/` returned the
`hello` stub, `/today` and `/api/...` returned 404, and `open() "/usr/share/nginx/html/today"` showed
in `error.log` under `server: dev.ahsanworks.com`.

Checklist before debugging any screenshot-reported bug:

```bash
curl -s https://<reported-host>/ | grep -o 'assets/index-[^"]*js'   # compare with dist/index.html
curl -s -o /dev/null -w '%{http_code}\n' https://<reported-host>/<deep-route>
sudo -n grep -rn "<reported-host>" /etc/nginx/projects/
```

Different/absent asset hash ⇒ the reported host is not serving your build. Fix and verify on the host
that *is* deployed, and tell the user their bookmark is stale rather than re-pointing DNS unasked.

Vision models will corroborate a phantom on this class of bug: asked to zoom the box, one returned
"the area before the slash is plain white/card background" (true) and another on a cropped region
reported `"/ 16"` with no digit at all (it was cropped out). Neither identified *why*. The computed
colours did, in one probe.
