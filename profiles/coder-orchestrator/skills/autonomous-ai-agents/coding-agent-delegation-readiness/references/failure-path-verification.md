# Verifying the failure path, not just the success path

Green tests prove the happy path. A feature that *promises* safety ("your previous entry was kept",
"retry") has a second contract that unit tests rarely prove and reviewers increasingly ask for:
what the user actually sees when the write fails.

## The transferable pattern

A failed-write test written to assert only state can *pass while the UI silently swallows the error*.
In one session the test asserted "the old log row survives" and the run still failed — with
`Vitest caught 1 unhandled error: Error: offline`, because `api.post` rejected inside an event
handler with no `catch`. The loss-of-feedback was invisible to the assertion and obvious to the
runner. Treat an unhandled-rejection warning as a **finding**, not noise.

Fix shape, then prove both halves:

```tsx
const [logError, setLogError] = useState('');
async function log(...) {
  // write first, delete the superseded row second: a failed write must not destroy prior data
  try { await api.post(...); } catch { setLogError('Could not log that entry. Your previous entry was kept — retry.'); return; }
  for (const entry of replaced) await api.delete(...);
  await load();
}
...
{logError && <p role="alert" className={errorClass}>{logError}</p>}
```

Test asserts the two things a user can observe:

```tsx
vi.spyOn(api, 'post').mockRejectedValue(new Error('offline'));
const del = vi.spyOn(api, 'delete').mockResolvedValue({});
await user.click(screen.getByRole('button', { name: /High/ }));
await waitFor(() => expect(del).not.toHaveBeenCalled());   // no destructive step ran
expect(logs).toHaveLength(1);                              // prior value survives
expect(await screen.findByRole('alert')).toHaveTextContent(/previous entry was kept/i);
```

Order matters and is assertable: **write-then-replace**, never delete-then-write. Same rule for the
"do all the defaults" button — one rejection mid-sequence must not leave a half-applied state
silently, so wrap the whole sequence and surface one alert.

## Proving it on the deployed app (no source changes, no rebuild)

Abort the one request in a real browser and observe the UI. Playwright, run from `/tmp` so nothing
enters the repo:

```js
await ctx.route('**/api/todos/*/logs', (route) => route.abort());
await card.getByRole('button', { name: /Low 1 pts/ }).click();
const alertText = await page.getByRole('alert').first().textContent();
await ctx.unroute('**/api/todos/*/logs');
// then read the datastore through the public API to prove nothing was lost
const logs = await page.evaluate(async () => (await (await fetch('/api/todos/today')).json())
  .todos.find((t) => t.title === '…').logs.filter((l) => l.criterionKind === 'ordinal').map((l) => l.value));
```

Expected evidence, quoted verbatim in the report:

```
alert: "Could not log that entry. Your previous entry was kept — retry."
ordinalLogs: [3]      ← prior score survived
pageErrors: []
```

## Operational notes that cost time to rediscover

- Playwright is not installed in most project repos. Reuse another project's module and an already
  downloaded browser instead of adding a dependency: `NODE_PATH=<other-project>/node_modules` plus
  `chromium.launch({ executablePath: '<~/.cache/ms-playwright>/chromium_headless_shell-<ver>/chrome-linux/headless_shell' })`.
  Check the cache directory for the version that is actually present; a hard-coded revision fails with
  `Executable doesn't exist`.
- The Browserbase-backed `browser_*` tools may report a desktop viewport regardless of resize attempts.
  When a mobile-width judgement is the point, take the screenshot from Playwright with an explicit
  `viewport` + `deviceScaleFactor` and inspect that file — don't infer mobile layout from a 1280px capture.
- `getByRole('button', { name: /A|B/ })` throws a strict-mode violation when both exist. Target the
  submit button structurally (`form button[type="submit"]`) or scope to the card via an ancestor XPath
  such as `locator('xpath=ancestor::div[.//button[contains(normalize-space(),"pts")]][1]')`. Broad
  `div` filters with `.last()` are fragile and pick the wrong card.
- A multi-step save (node → rule → criteria) that runs as separate requests must become **one
  transaction endpoint**; the reviewer will reproduce a partial save. UI: keep the dialog open, show
  `role="alert"`, offer retry, and only close on success.

## Scheduling/backfill invariants worth asserting directly

Time-driven auto-logging produced the most findings of anything in that session. Assert each as a
separate test against an injected clock:

- never write a date earlier than the entity's own creation local date;
- never rewrite a *settled* past day — if any log exists for that date, leave it alone;
- count all non-generated progress (`manual` **and** `ai_confirmed`) when computing a shortfall;
- a met/exceeded target, and an `unlimited` target that already has progress, produce **nothing**;
- blank configured time means the default (22:00), never "immediately due" — use `||`, not `??`;
- reruns at the same instant are idempotent, and generated rows are not user-undoable into
  immediate re-creation.
