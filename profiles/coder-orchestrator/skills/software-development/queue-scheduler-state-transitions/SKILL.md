---
name: queue-scheduler-state-transitions
description: Implement and verify queue schedulers where lifecycle states determine whether the next item may claim a lane, worker, or concurrency slot.
---

# Queue Scheduler State Transitions

Use for job boards, approval workflows, CI queues, worker pools, and other schedulers where an item can remain unfinished without continuing to consume execution capacity.

## Core model

Classify every lifecycle state by **scheduling effect**, separately from its user-facing meaning:

- **Consumes capacity:** actively running, or intentionally holding a lane/worker slot.
- **Releases capacity:** awaiting review/approval or otherwise idle, even if not complete.
- **Policy-dependent:** blocked/error states may reserve capacity to force intervention or release it to maximize throughput. Preserve the product’s explicit policy.

Do not assume “not done” means “blocks the queue.” State transitions and scheduling capacity are separate concerns.

## Implementation workflow

1. Locate the actual eligibility predicate and atomic claim operation.
2. State the intended blocking and non-blocking sets before editing.
3. Add a focused failing regression first.
4. Make the smallest predicate change that reflects the intended sets.
5. Keep the claim atomic; selection eligibility alone does not prevent duplicate starts.
6. Verify the changed non-blocking state and every neighboring blocking state.

For SQL schedulers, a narrow change to a `NOT EXISTS` state set is preferable to adding a second scheduler path when the existing claim operation already provides concurrency safety.

## Focused regression contract

Create a predecessor in the state being reclassified and a following queued item in the same lane. Run one scheduling pass, then assert that the following item was genuinely claimed:

- state changed to running/in-progress;
- attempt count incremented;
- one running execution record exists.

Do not settle for asserting that a query returned the item.

Add or preserve separate cases showing active-running and policy-blocking states still prevent the next item from starting.

If execution launches asynchronously, use a fake downstream service held open by a channel. Inspect claimed/running state while it is blocked, then release it in cleanup so shutdown cannot hang or leak goroutines.

## Finalize with a detached context; make force able to recover staleness

A worker that claims a row and then completes it with the same context it started with will strand
that row the first time the caller goes away. `Execute(ctx, job)` → `FinishSubtask(ctx, ...)` looks
correct and passes every test, because tests never cancel.

- The **claim** may use the request context (cancelling before the row is claimed is correct).
- The **completion write** (status, session id, tokens, error, dispatch-log row) must NOT. Use
  `context.WithoutCancel(ctx)` for that block, or the row stays `running` forever on client
  disconnect, shutdown, or proxy timeout.
- Symmetrically, `force` must be able to release a stale claim. An unconditional
  `if status == "running" { return conflict }` makes a stranded row unrecoverable — the exact state
  a cancelled request produces. Gate recovery on evidence of staleness (`started_at` older than a
  threshold), not on the fact that it is merely running, or two concurrent force calls both win.

Focused regressions to leave behind:

1. Cancel the context mid-execution; assert the row reaches a terminal status instead of `running`.
2. Start a run, then call the claim with `force`; assert it is either rejected (fresh row) or
   succeeds (aged row) per the chosen staleness rule — and that a *stale* row is never permanent.

## User-facing queue versus execution status

When the product must differentiate waiting from active provider work, first check whether existing lifecycle states already encode that boundary. Prefer a presentation-only mapping when they do:

- queued/waiting state (for example `todo`) → explicit static label such as “Job queued”;
- claimed/running state (for example `in_progress`) → explicit active label such as “Provider is processing…”;
- review, blocked, and completed states → no live-execution indicator unless the product specifies one.

Do not add a database state, API field, or scheduler transition merely to expose wording already derivable from the canonical lifecycle state. Reserve motion for genuine active work; a queued indicator should be visually static so waiting cannot be mistaken for execution. Keep labels available as text and use `role=status` or live-region behavior only where announcements are useful.

Focused UI regressions should assert both text and semantics: queued renders its static marker without active animation, running renders the processing marker, and neighboring non-live states render neither. If the provider has a private upstream queue that the API does not expose, state that boundary rather than pretending the local queued state represents it.

## Verification

- Copy the exact test name from source or list tests before filtering.
- Anchor exact test filters where supported.
- Treat “no tests to run” as failed verification even if the test command exits zero.
- Run the focused test, then the relevant package/module suite.
- After deployment, use two safe queued fixtures to verify the actual transition when feasible.
- Service-active and HTTP 200 checks prove availability, not scheduler behavior. If authenticated behavioral E2E is unavailable, report that boundary explicitly.

## Pitfalls

- Removing a review state from a blocking set while accidentally weakening blocked/running behavior.
- Testing lifecycle labels instead of claim-side effects.
- Allowing fake executions to finish before assertions, making state checks race-prone.
- Reporting a zero-exit filtered test command that matched no tests.
- Calling deployment E2E-verified based only on process health or an HTTP response.

See `references/review-state-capacity.md` for a concrete state-table and deterministic test recipe.

See `references/future-dated-head-of-line.md` when a future-dated head item must hold its FIFO lane without consuming capacity or allowing later items to leapfrog it. Keep the due-time predicate outside the subquery that identifies the positional head.

See `references/review-phase-replies-and-text-approval.md` when feedback must reset the workflow phase, proposal-only output was misclassified as done, text replies should share the button approval transition, or an already-misclassified persisted row needs an auditable repair.

See `references/account-scoped-live-and-backfill-queues.md` when live events and historical recovery share a durable per-account queue; it covers account-scoped leases, explicit live priority, failure barriers, onboarding fallback, provider-boundary honesty, and behavioral E2E requirements.

See `references/time-driven-default-logging-and-catch-up.md` when configured local-time defaults must run without page traffic and recover missed dates after restart; it covers deterministic time seams, bounded catch-up, timezone/day eligibility, repetition shortfalls, per-note idempotency, timer shutdown, and release tests.