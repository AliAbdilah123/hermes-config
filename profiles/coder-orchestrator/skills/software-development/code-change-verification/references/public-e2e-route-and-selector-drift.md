# Public E2E route and selector drift

Use this when a deployed change passes local tests/builds but the repository's public E2E fails before reaching the changed behavior.

## Separate harness drift from product failure

1. Read the E2E script before interpreting its failure.
2. Compare its default base URL with the project's current public URL/metadata. If they differ, rerun with the script's supported URL override rather than editing product code.
3. If an accessible control was added near a form field, check for selector ambiguity. For example, a password input labeled `Password` plus a `Show password` button can make `getByLabel('Password')` non-unique. Prefer a role-constrained selector such as `getByRole('textbox', {name: 'Password'})`.
4. Patch the reusable E2E harness when its selector is genuinely stale, then rerun it. Do not weaken product accessibility to preserve a broad test selector.
5. If the broad suite then fails on unrelated stale fixture labels or tenant names, run a minimal public browser probe for the exact acceptance path. Record both facts: scoped acceptance passed; broader suite remains blocked by unrelated harness/fixture drift.
6. In an ad-hoc browser probe, apply the canonical suite's expected-error exclusions (for example, the initial unauthenticated session request returning 401). Otherwise a valid authentication bootstrap can be misreported as a browser regression.
7. After restarting a service, do not treat `systemctl is-active` as readiness. Poll the local health endpoint with a bounded retry, then verify the public health endpoint and deployed asset fingerprint before browser acceptance checks.

## Extending a shared multi-account loop with a new feature flow

Public E2E scripts are usually one loop over N accounts doing a cross-product of role checks. Adding a feature means adding one `if(username===...)` block, not a second script.

- Anchor the block on a single named account (for example the one cashier whose tenant you control), never on a role, or it runs N times and pollutes state.
- Make the fixture unique per run (`E2E Guest ${Date.now()}`) and clean up your own record, so reruns against a shared dev database stay idempotent.
- Prove the full lifecycle the user asked for, then prove the *negative* space: the deleted record is gone from the list but still present in the audit/ledger page. Deletion is only verified by both halves.
- Assert on rendered text, not on the API's enum casing. A badge rendered through `action[0].toUpperCase()+slice(1)` matches `Create`, not `create`; an exact-text assertion on the raw value fails against a perfectly good UI. When a text assertion fails, screenshot/DOM-read the cell before touching product code.
- Keep the new block's own `page.goto` to any secondary route (history, ledger) and re-assert its table there; a dialog assertion does not transfer across navigation.

## Base URL may be a retired path-prefix route

A project can migrate from `dev.ahsanworks.com/projects/<slug>/` to `dev-<slug>.ahsanworks.com` while the E2E script still defaults to the old one. Probe both candidates (`curl -o /dev/null -w '%{http_code}'`), run with the override (`POS_E2E_URL=... npm run test:e2e:public`), and report the stale route as a separate finding. Do not edit nginx or product routing mid-verification unless the user asked for it — the acceptance target is the URL that returns 200.

## Hidden duplicates, not stale selectors

When an assertion helper fails with `locator resolved to hidden` but a manual probe shows the text on screen, the selector is fine and the *helper* is wrong: `.first()` grabbed an earlier hidden copy (hover tooltip, `aria-hidden` shadow copy, closed drawer).

```js
// wrong: first() may pick a hidden match, so waitFor('visible') never resolves
async function assertVisible(locator,label){await locator.waitFor({state:'visible'});...}
// right: filter to visible BEFORE taking one
async function assertVisible(locator,label){
  const visible=locator.filter({visible:true}).first();
  await visible.waitFor({state:'visible',timeout:15000});
  assert.equal(await visible.isVisible(),true,label);
}
```

Then drop redundant `.first()` from call sites — `locator.first().filter({visible:true})` still binds to the one hidden element.

## Await inside a callback is a syntax error, not a timeout

`list.find(label=>label!==await selector.inputValue())` fails at parse time with `SyntaxError: Unexpected reserved word` — the arrow function is not `async`. Hoist the await:

```js
const current=await selector.inputValue();
const target=list.find(label=>label!==current)||list[0];
```

## Per-role chrome is not universal

Guards that assume the standard shell break on kiosk/display roles that render a bare `<main>` with no nav. Branch the logout/navigation probe by role (`if(role==='display') assert no nav exists`) instead of forcing one chrome contract on every identity.

## Assert scope, not fixture names

Seed label literals (`Kopi Ombak Harbor`) drift as real tenants get added to a shared dev database, so an exact-text assertion reports product failure when only the fixtures moved. Assert the *constraint* instead:

- tenant admin: exactly one option in the Business selector, and it is not the global scope;
- multi-business manager: exactly N assigned options, then switch to a different one and read the selector value back;
- superadmin: the portfolio still shows a live marker for each seeded tenant.

Keep at least one marker assertion so tenant isolation is still proven; replace only the brittle exact-name/order expectations.

## Logout/navigation probe

For logout route-reset changes, verify all of the following in a fresh public browser context:

- sign in from the public root;
- navigate to a non-root protected route;
- activate the real Sign out control;
- wait for the login heading;
- assert the browser pathname is exactly `/`;
- where required, sign in as another role and confirm role-based root routing rather than inherited history.

A login screen alone is insufficient evidence: the old protected pathname can remain while unauthenticated content renders.
