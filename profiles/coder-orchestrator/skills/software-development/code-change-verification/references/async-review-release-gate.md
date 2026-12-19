# Asynchronous review release gate

Independent review is a hard pre-release gate even when delegated in the background.

**Scope the review to the code that changed.** A verdict on the wrong diff is not a gate — for
working-tree reviews of delegated work (mixed modified + untracked new files), the invocation scope
and the "green tests are not review evidence" defect taxonomy are in
[review scope and verdict integrity](review-scope-and-verdict-integrity.md).

For self-review of uncommitted work via the Codex CLI (`codex exec review --uncommitted`), including
how to treat findings as stale claims rather than facts, and why the parent must not double-fix
alongside a delegated reviewer, see [codex self-review loop](codex-self-review-loop.md).

1. Dispatch review early enough to overlap with tests and other non-release work.
2. Do not commit, push, deploy, or report READY while the verdict is pending. “Dispatched” is not “passed.”
3. Evaluate every finding before release. For valid findings, add a failing regression test, apply the smallest fix, and repeat full verification.
4. If a verdict arrives after an incorrect completion claim, correct the record immediately, fix and redeploy, then publish fresh test, public E2E, commit, and push evidence.

This prevents a race where an implementation is released before its independent reviewer identifies a committed-write reconciliation bug, unsafe numeric boundary, authorization gap, or similar edge case.

## Expect several rounds; each round needs fresh verification

A first review pass on polished-looking UI work found two blockers and four smaller gaps. The corrected diff then failed a second pass on two *new* defects introduced by the first fix — hiding visual labels with CSS `visibility: hidden` also removed them from the accessibility tree, and folding `busy` into a prerequisite check produced false "select a table" guidance while a request was in flight. A third and fourth pass converged.

Practical rules:

- Fix only the cited findings. Do not fold in opportunistic refactors; each extra edit creates a new surface for the next pass to reject.
- Re-run the full suite, typecheck, lint, and build against the *corrected* tree before dispatching the next review. A review of a tree that has unverified edits wastes a round.
- Write the demotion/removal of a prior claim into the test itself (assert the accessible name, not `textContent`; assert the guidance has no `aria-describedby` while busy). Otherwise the same defect returns.
- Treat "APPROVED" as trigger for commit → push → deploy → public E2E, in that order, never partially.

## Disposition findings against current code before fixing them

A delegated review reports on the tree it was handed, not the tree you have now. Because
review is dispatched early and lands minutes later, earlier fix rounds may already cover
some findings — and fixing an already-fixed defect means writing a second, competing
implementation of the same guard.

Two extra hazards when the review target is uncommitted:

- **Re-stamp line numbers before citing them.** In a long review the parent may keep editing. Compare `stat -c '%y %n' <changed files>` against when you read them; if mtimes moved, re-read and fix your `file:line` references, or say in the verdict that the tree changed mid-review. A correct finding with a stale line number reads as a wrong finding.
- **Call the path twice, in a copy of the environment.** Idempotency, retry, and scheduler claims cannot be established from one invocation, and a passing suite usually exercises one call per test. Re-run the state-changing function (or click, in a browser) a second time and diff the persisted rows.

For each finding, in order:

1. Open the cited `file:line` and check whether the defect is still present at HEAD.
2. If already fixed, say so explicitly in the reply ("two of the three HIGH findings were
   already fixed before it reported") and cite the fix.
3. If still present, add the failing regression test, then the smallest fix.

Findings also arrive in mixed validity. In one batch of six: two HIGH items were already
fixed, one was a false alarm (the reviewer flagged `cond.Wait()` without cancellation
wake-up; the code actually used a channel + `select` on `ctx.Done()`), and three were
real. Adding a regression test to the false-alarm area is the right response — it locks
in the correct behavior without changing working code. Do not "fix" working code to
satisfy a reviewer.

## When a new guard breaks the deployment's own configuration

A security fix can be correct in general and wrong for this host. An SSRF guard rejecting
loopback/private addresses would have blocked the app's own `HERMES_URL=http://127.0.0.1`.
Distinguish trust levels instead of weakening the check: validate values that arrive
through the API (untrusted), and allow operator-supplied environment configuration to
point at local addresses. Verify against the *real* deployed config before declaring the
guard done — read the actual `.env`/unit file, do not assume.

## Stale background notifications

A backgrounded process's completion notice can arrive long after the fix it describes. A `TimeoutError` notification for an E2E run at T0 was still surfaced while the T+30 corrected run had already passed.

Before reacting to any background failure notice, compare its timestamp against the latest commit and the most recent successful run of the same command. If the notice predates the fix, say so plainly and cite the passing run's session id — do not re-open the work, and do not silently ignore it either.