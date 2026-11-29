# Reviewing generated payment implementations

Use after a broad coding-agent pass claims payment work is complete.

## Requirement-to-evidence matrix

For each requested behavior, require all applicable evidence columns:

| Behavior | Durable schema | API/state transition | Authorization/privacy | Reachable UI | Focused tests | Public E2E |
|---|---|---|---|---|---|---|
| Checkout intent | owner + immutable intent + selected items | create/adopt | owner-scoped URL | checkout/resume | replay and mismatch | genuine provider URL |
| Provider completion | invoice correlation | canonical finalizer | callback auth | neutral confirmation | mismatch/duplicate/concurrent | persisted buyer benefit |
| Manual transfer | receipt + selected items | submit/review/finalize | private receipt | upload/review | amount/currency/race | member→admin→member |

A blank cell means incomplete, even if broad tests pass.

## Fast rejection signals

- Callback changes `status='paid'` but does not invoke the same transactional settlement/fulfillment path used elsewhere.
- Checkout stores total but no durable selected-item mapping.
- Idempotency lookup uses only a caller-supplied key and returns a hosted invoice URL.
- Webhook trusts payload status/amount instead of fetching provider truth.
- Manual-transfer approval marks all selected items paid without server-recomputed amount/currency and explicit discount allocation.
- Receipt is represented as a raw attachment ID rather than an authorized upload and private retrieval flow.
- New routes/tables exist, but API clients, forms, review controls, or return states are absent.
- Expansion adds no focused tests or public E2E; unchanged legacy E2E count is not coverage.

## Review sequence

1. Read approved requirements and current diff, not the agent summary.
2. Trace one purchase end to end through schema and code.
3. Attempt cross-owner idempotency replay and URL retrieval.
4. Attempt amount/currency/selected-item tampering.
5. Trace duplicate and concurrent provider completion to exact benefit count.
6. Check manual receipts for MIME/size/ownership/privacy enforcement.
7. Check public projections for linked private resource leakage.
8. Compare new UI controls with every new backend capability.
9. Verify tests fail when fulfillment, ownership checks, or provider verification are removed.
10. Return numbered findings with file/line evidence; after fixes, re-review the code rather than accepting a resolution claim.
