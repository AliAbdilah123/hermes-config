# Delegated review → fix rounds

For work implemented by an external coding CLI (Codex etc.), verification is not
"tests pass". Independent review passes over a new subsystem routinely find
state-mutation and trust-boundary defects that green tests miss. Budget for
**2–3 review rounds** on anything bigger than a bug fix.

## Running the reviewer

```
codex exec review --uncommitted    # scope comes from flags, NOT a prompt
codex exec review --base origin/master
codex exec review --help           # when unsure
```

- `codex exec review` accepts **no free-text prompt**. Appending instructions
  after the flags is ignored or rejected. Scope lives entirely in
  `--uncommitted` / `--base` / a positional target.
- Launch with `background=true, pty=true, notify_on_complete=true,
  timeout=900`. A real diff takes 3–10 minutes.
- Progress with `process(action="wait", timeout=180)`; `timeout` is clamped at
  180s, so loop on `wait` rather than polling.
- Output is a reasoning trace plus a final findings block. The verdict and
  `[P1]/[P2]/[P3]` items are in the last few hundred chars — `process(action="log", offset=...)`.

## Findings are advisory, not ground truth

The reviewer works from a diff snapshot and its own reading of the tree. Two
failure modes recur:

1. **Stale findings** — it re-reports defects already fixed in a later commit
   (it saw an older tree). Verify with `grep` / `sed -n` on current source.
2. **Invented or misattributed findings** — it describes a code path it never
   opened, or cites a line range that doesn't contain the defect.

Before writing a fix prompt, open each cited `file:line` and confirm. Drop
anything that no longer reproduces. "Fixing" already-correct code churns the
diff and can introduce the bug the reviewer imagined.

## One fix prompt per round

Batch all confirmed findings into a single `codex exec` fix prompt with strict
TDD (failing test → run it → minimal fix → rerun), rather than serial one-fix
runs. Cheaper, and it keeps the reviewer's cross-cutting context in one place.

```
codex exec --dangerously-bypass-approvals-and-sandbox -C <repo> \
  'Fix exactly these N confirmed findings with strict TDD ... Do not change
   anything else, no refactors, no new dependencies, no deploy/commit. Finish
   with go test ./..., go vet ./..., go build ./..., node --check, git diff --check.'
```

Then re-run the reviewer against the new tree. Round 2 is where the expensive
defects show up.

## Defect classes worth expecting on new subsystems

Confirm each against source, but these are the recurring ones:

- **Request-context cancellation leaves state wedged.** An HTTP handler passes
  `r.Context()` into a long-running job; the completion `UPDATE` then runs on a
  cancelled context, the row stays `running` forever, and the claim guard
  refuses every retry. Finalize with `context.WithoutCancel(ctx)` and let a
  forced retry recover a genuinely stale row (time-gate it, or concurrent
  force calls race).
- **Per-call semaphore instead of a process-wide one.** Each `Run()`
  constructing its own limiter means N concurrent calls each get the full
  allowance, so the configured cap is never actually enforced.
- **Migrations that rewrite the version downward.** An unconditional ladder of
  `PRAGMA user_version=3,4,...8` silently downgrades a database created by a
  newer build. Read the current version first and refuse when it exceeds what
  this build supports.
- **Missing ownership checks on nested routes.** `/a/{id}/b/{childID}/action`
  that parses `id` but only dispatches on `childID` lets any parent id reach
  any child.
- **SSRF in any endpoint that fetches a stored URL** (connection probes,
  webhook tests, import-from-URL). See the guard/reality split below.
- **Identity keys colliding across tables.** Two independent ID sequences
  formatted into the same `TSK-<id>` key produce duplicate identifiers and
  attach history to the wrong record. Prefix by origin (`MTS-` vs `TSK-`).
- **Paused wait loops without cancellation.** Check the actual primitive: a
  `chan struct{}` + `select` on `ctx.Done()` is already cancellation-safe and
  needs a test, not a rewrite. `sync.Cond.Wait()` is not.
- **Dead controls.** A setting persisted and rendered but read by nothing is
  worse than an absent one. Delete it or wire it — never ship a toggle with no
  behavior behind it. Likewise a control whose write only takes effect after a
  restart should either reconfigure live or say so.

## Outbound-URL validation: guard vs reality

Adding host validation to an outbound probe is correct, and it is also the
easiest way to break your own deployment. Before shipping:

1. Read the deployment's actual config for the values being validated.
2. Check whether the platform's own service URL is loopback
   (`HERMES_URL=http://127.0.0.1:...` is normal on a single-VPS stack).
3. If so, **split trust**: validate only values users can write at runtime
   through the API; treat operator-supplied env config as trusted.
4. After restart, re-probe the deployed instance end to end — a guard that
   rejects the real config looks identical to a working guard at unit-test
   level.

Verify the block *and* the restore in one pass:

```
curl -sS -X PUT $BASE/api/settings -d '{"ai.base_url":"http://169.254.169.254/..."}'
curl -sS -X POST $BASE/api/settings/test        # expect "<key> is invalid"
curl -sS -X PUT $BASE/api/settings -d '{"ai.base_url":"<real value>"}'
curl -sS -X POST $BASE/api/settings/test        # expect ok:true
```

## Clean up after probe writes

Review/E2E passes that create rows through the real API leave artifacts in the
live database. Delete them by name pattern before reporting done, and restore
any setting you changed (concurrency limits especially — verify the restored
value through the read endpoint, not just the write response).
