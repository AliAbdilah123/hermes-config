# Ad-hoc verification evidence

Use this when the workspace verifier does not recognize a canonical command, even if the repository has a `Makefile` or equivalent. Treat verifier metadata as a separate acceptance gate from directly running project commands: after the last edit, run this script even when the same tests/build just passed individually, so final evidence is both fresh and recognizable.

1. Create the script with `mktemp /tmp/hermes-verify-<project>-XXXXXX`; retain the actual returned path for reporting.
2. Use `set -euo pipefail` and run fresh, uncached behavior tests (`go test -count=1`, or the ecosystem equivalent), static checks, production builds, and a focused runtime smoke test.
3. For server smoke tests, start the server as a tracked background process when tooling requires it. Poll readiness quietly (`curl -fsS ... >/dev/null 2>&1`) until success, then execute explicit live/ready assertions. A loop that merely expires is insufficient: record readiness in a flag or make a final mandatory request.
4. Preserve the script exit code and remove the script plus temporary binaries, databases, and logs with a trap.
5. Report this specifically as **ad-hoc verification**, not “suite green.” Quote only evidence from the latest run.
6. Report the exact temporary path actually used. Never reuse a path or runtime claim from an earlier run, and do not claim startup/health/database evidence if the latest script only ran tests and builds.
7. When verifier metadata explicitly says `unverified`, treat that as the controlling gate even if repository-native checks passed. Run one final temporary verifier after the last edit and directly reference every reported changed path. For generated UI, assert both the new markup/style and removal of obsolete behavior. Describe this as ad-hoc evidence, not suite green; do not recommit unchanged code merely to attach evidence.
8. Any edit after the ad-hoc run invalidates its evidence. Rerun after the true final edit.
9. For embedded full-stack assets, make focused assertions across every changed layer: route/markup references the new versioned assets, obsolete references are absent, CSS contains the responsive surface, JavaScript contains the intended API/action hooks, and fresh store/API behavior tests pass. Asset existence or `node --check` alone is insufficient integration evidence.
10. Confirm cleanup in the same shell invocation (`rm`, disable the trap, then `test ! -e "$verify"`) before reporting that the temporary verifier was removed. A trap alone is not evidence of cleanup, and the shell's printed script path plus exit code should be retained in the final summary.

A successful final marker is useful only after every preceding command and runtime assertion is guarded by `set -e` and has genuinely passed.

## Public E2E when the repo has no Playwright dependency

Do not conclude "browser QA unavailable" because the project lacks `playwright`. Reuse an
installed copy from a sibling project and point at an existing browser binary — that keeps
the repo's dependency list untouched:

```bash
NODE_PATH=/home/ubuntu/projects/<other>/node_modules node /tmp/<proj>-e2e.mjs
```

```js
const browser = await chromium.launch({
  executablePath: '/home/ubuntu/.cache/ms-playwright/chromium_headless_shell-1234/chrome-linux/headless_shell',
});
```

Check `ls ~/.cache/ms-playwright` for the installed revision; the version Playwright looks
for by default often differs from what is on disk. For a mobile screenshot, set
`newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })` and inspect the
PNG, because the interactive browser session may stay at 1280px no matter what the page asks
for.

Write the E2E so failures are data assertions, not selector luck:

- Query the same API the UI writes to (`/api/todos/today`) and assert the persisted shape —
  value, `criterionKind`, and that a repeated action replaced rather than appended.
- Scope a card with `heading.locator('xpath=ancestor::div[.//button[normalize-space()="+1"]][1]')`
  instead of `.last()` on a `div` filter, which resolves to the wrong ancestor.
- Log in through the real form, but click `form button[type="submit"]` — a
  `getByRole('button', {name: /Create account|Sign in/})` regex matches the two toggle
  buttons and fails strict mode.
- Keep the run non-zero-exit on failure and print one `ok -` line per check so the final
  transcript is the evidence.

## Prove a background scheduler, not just its unit test

When the change adds a timer/cron/queue, a passing store-level test proves the function, not
that anything fires. Verify with the page untouched: create the record via API, read a
derived endpoint before any UI request, wait one tick interval, read again, then read after a
second tick and assert the values are identical (idempotent). Record that sequence verbatim
in the summary; "the scheduler is started at boot" in the diff is not evidence.
