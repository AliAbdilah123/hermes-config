# Browser E2E via raw Chrome DevTools Protocol (no Playwright dependency)

Use when a change needs real browser proof — interaction, responsive layout, console
errors — and adding Playwright/Puppeteer to the project would violate the dependency
budget (which it usually does: it is a *test* dependency for a product that does not
ship a browser).

Do not conclude "browser checks are not possible here" and fall back to screenshots
only. A headless Chromium binary plus Node 22's built-in `WebSocket` is enough, with
zero installed packages.

## Prerequisites check

```sh
node -v                                   # >= 22 has global WebSocket and fetch
node -e "console.log(typeof WebSocket)"   # function
ls ~/.cache/ms-playwright/                # chromium-XXXX/chrome-linux/chrome
```

If a Playwright browser is already cached (from any earlier project), reuse the
binary directly. Do not `npx playwright` in the target repo.

## Minimal driver

Spawn Chromium with `--remote-debugging-port`, poll `/json/list` for the page target,
then speak CDP over the WebSocket. The whole harness is ~40 lines and lives in `/tmp`,
never in the repo:

```js
import { spawn } from 'node:child_process'

const CHROME = '/home/ubuntu/.cache/ms-playwright/chromium-1234/chrome-linux/chrome'
const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-port=9334', '--window-size=1440,1000', 'about:blank'], { stdio: 'ignore' })

const sleep = ms => new Promise(r => setTimeout(r, ms))
let target
for (let i = 0; i < 80; i++) {
  try {
    const l = await (await fetch('http://127.0.0.1:9334/json/list')).json()
    target = l.find(t => t.type === 'page'); if (target) break
  } catch {}
  await sleep(250)
}
const ws = new WebSocket(target.webSocketDebuggerUrl)
await new Promise(r => ws.addEventListener('open', r, { once: true }))

let id = 0; const pending = new Map(); const logs = []
ws.addEventListener('message', ev => {
  const m = JSON.parse(ev.data)
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + m.params.exceptionDetails.text)
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text)
})
const send = (method, params = {}) => new Promise(res => {
  const n = ++id; pending.set(n, res); ws.send(JSON.stringify({ id: n, method, params }))
})
const evalJS = async expression => (await send('Runtime.evaluate',
  { expression, returnByValue: true, awaitPromise: true })).result?.result?.value

await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable')
await send('Page.navigate', { url: 'https://host/' }); await sleep(2500)
console.log(await evalJS(`document.querySelectorAll('.work-item').length`), logs)
```

Collect results into a `PASS`/`FAIL` array and `process.exit(1)` if any failed, so the
harness is a real gate rather than a transcript a human has to read.

## What to assert

Assert *computed behavior*, not presence. The checks that found real bugs this session:

- **Interaction round-trip**: click a row → assert the detail pane populated with that
  row's identifier (not just "the pane is visible").
- **Tab/state switching**: click each tab, assert `aria-selected="true"` moved.
- **Theme toggle**: assert the root class actually flipped.
- **Layout overflow at a target viewport**: `document.documentElement.scrollWidth >
  window.innerWidth` catches clipping without needing a screenshot.
- **Element bounding boxes** catch the specific defect a screenshot review misses:
  a control whose text is clipped or whose box collapsed to ~26px. Read
  `getBoundingClientRect()` for the suspect element and compare against its label.
- **Secret leak**: assert the response body contains no raw credential-shaped strings.
- **Console cleanliness**: fail on any error-level log or uncaught exception.

## Screenshots and vision review are complementary, not a substitute

A vision model reviewing a screenshot invented a plausible-sounding cause for a visual
defect ("the gray shape is a fixed offscreen drawer shadow") that the DOM said was
something else entirely. Use screenshots to *notice* that something is wrong; use CDP
DOM/geometry queries to *diagnose* it. Never enact a fix based on a vision model's
theory of the cause without confirming it against the DOM.

## Request interception without network access

To prove a button calls the right endpoint, monkey-patch `fetch` inside
`Runtime.evaluate` and record URLs instead of stubbing at the protocol layer:

```js
const calls = await evalJS(`(async () => {
  const calls = []; const of = window.fetch
  window.fetch = (u, o) => { calls.push(String(u)); return new Promise(() => {}) }
  document.querySelector('#dispatch-item').click()
  await new Promise(r => setTimeout(r, 400))
  window.fetch = of
  return calls
})()`)
// assert no /triage/ call; assert the /dispatch endpoint was hit
```

This distinguishes "the button posts to the wrong URL" from "the button does nothing"
without needing a live backend to accept the request.

## Pitfalls

- Cache-busting: after editing CSS/JS served by a Go binary, append a version query to
  the `<link>`/`<script>` in `index.html` (`?v=20261213g`). Without it, a Cloudflare-
  fronted or browser-cached bundle makes you re-diagnose an already-fixed bug. Bump it
  on *every* asset edit, not just the first.
- Bumping the token is not proof the CDN propagated. Check which token the live HTML
  actually references, and check the *busted* URL's `cf-cache-status` — the CDN can serve
  correct fresh bytes at `?v=NEW` while still holding a stale object at the bare path.
  Diff served bytes against the local file rather than trusting a 200:

  ```sh
  curl -sS https://host/ | grep -o 'app\.\(css\|js\)?v=[^"]*'   # token the page loads
  curl -sSI 'https://host/app.css?v=NEW' | grep -i 'cf-cache-status\|^age:'
  ```

  Compare length plus a distinctive selector against the local file. A stale bare path is
  harmless when the page loads the versioned URL — report that plainly with the TTL
  (`max-age=14400`) instead of calling the deploy broken or purging cache unprompted.
- Give each concurrent harness its own `--remote-debugging-port`; two runs sharing a
  port will attach to each other's page.
- `proc.kill()` before `process.exit()` or orphaned Chromium processes accumulate.
- Fixed `sleep()` after navigation is acceptable for a local harness, but poll for the
  specific element you need when the page does real async loading, rather than guessing
  a larger sleep.
