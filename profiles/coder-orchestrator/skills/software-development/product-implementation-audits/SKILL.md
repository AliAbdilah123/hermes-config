---
name: product-implementation-audits
description: Evidence-based, read-only audits of an existing product against an approved MVP, PRD, business logic, roadmap, and canonical architecture.
---

# Product implementation audits

Use when asked what is genuinely complete, partial, missing, or broken in an existing repository. This skill governs read-only gap reviews, feature matrices, and MVP completion estimates.

## Core rule

Do not count a page, component, table, route, type, or test name as implementation. Trace each requirement through the real user path: frontend entry → API contract → authorization/validation → persistence → resulting state/activity → retrieval/rendering. Runtime behavior is strongest evidence when it can be exercised without violating the audit restrictions.

## Workflow

1. Read repository instructions and identify canonical product documents and architectural rules.
2. Capture the initial working-tree status.
3. Extract the requirements into a checklist using the user’s exact requested classifications and report sections.
4. Inspect schema, backend, frontend, permissions, tests, and cross-module contracts.
5. Run only side-effect-free checks allowed by the request.
   - For split frontend/API systems, verify both development and production topology. A dev-server proxy does not prove the built or previewed app can reach the API. Build/preview the frontend, probe a representative API path on that origin, and inspect whether the backend serves static assets or an external reverse proxy is actually documented/configured.
   - Separate product defects from prerequisites: code that advertises an unavailable feature or lacks deployment wiring is a confirmed product/architecture gap; absent credentials, public webhook ingress, provider subscriptions, or seeded operator data are environment/setup blockers unless the repository claims to provision them.
6. Recheck working-tree status; never clean or alter pre-existing files. If an allowed build regenerates ignored artifacts, confirm tracked/untracked status is unchanged and report any pre-existing dirt explicitly.
7. Produce a conservative report focused on actual behavioral gaps and MVP blockers.

See [references/read-only-mvp-audit.md](references/read-only-mvp-audit.md) for the evidence ladder, exact status rubric, contradiction checks, compact row format, and completion-percentage guidance.

For dedicated social or messaging inbox integrations, use [references/dedicated-account-messaging-audit.md](references/dedicated-account-messaging-audit.md). It covers inbox/service/end-user identity separation, runtime receiver wiring, webhook contracts, fallback ownership, live-provider evidence, and ignored-file secret hygiene.

For proposed provider-webhook capabilities such as attachments or rich media, use [references/provider-webhook-feature-audit.md](references/provider-webhook-feature-audit.md). It covers envelope tracing, trust-boundary preservation, database-level deduplication, payload-evidence hierarchy, minimum implementation, and security-focused test implications.

For multi-repository extraction audits, use [references/reusable-feature-slice-audit.md](references/reusable-feature-slice-audit.md). It covers canonical repository/lineage classification, exact path/function evidence, existing-skill deduplication, per-surface baseline verification, extraction readiness, and class-level `feature-*` proposals.

For requests to create a `features/` directory with complete product flows and step-by-step manual UI checks, use [references/feature-flow-ui-verification-docs.md](references/feature-flow-ui-verification-docs.md). It covers role/domain document structure, canonical deployment URL verification, implementation-to-UI tracing, runtime evidence wording, and commonly missed authorization, persistence, responsive, and cross-surface checks.

## Re-evaluating a plan against current code

When the user says "reevaluate based on the current state of code" (or asks whether an existing plan is still accurate), the deliverable is not a re-read of the plan — it is a plan-vs-code reconciliation. The original plan is often **already shipped**: the tree may be clean at a commit that closed it, so the real work is separating shipped from unstarted and correcting stale assumptions.

1. Establish ground truth first: `git status --short`, branch, current commit. Record whether the working tree is clean.
2. Verify each planned item against the **live schema** (`db.go`), the **route table** (`http.go` handler registration), and the **frontend types** (`types.ts`) — not against the plan's prose. Record a concrete evidence token per item (table/column name, route path, type definition). Absence of a token means "not started," never "assumed done."
3. Emit a two-column status table: ✅ Shipped (with evidence token) vs ❌ Not started (with the missing token). This is the legible core of the artifact.
4. Name the **corrections the re-evaluation forces**: features the plan framed as greenfield but which are actually a migration of a live model. For each, state what already exists and what the migration must preserve (e.g. charge identity is a `period_key` string, `group_members` is a composite-key table every query reads, an enum is still binary, the only payment endpoint is admin-only, there is no scheduler).
5. Update both the canonical markdown and the published HTML review artifact, re-publish with a fresh cache-busting query, and verify HTTP 200 + that the new heading is present in the public body. See `references/plan-reevaluation-against-code.md`.

## Final approval gate review of uncommitted work

When the ask is a release decision ("final approval review", "approve or block", "verify the cited findings are resolved"), the deliverable is a verdict backed by reproduced defects, not a re-read of the diff. Ordering matters:

1. `git status --short` + `git diff --stat` first. Uncommitted means the tree can move under you — re-run `stat -c '%y %n' <changed files>` before citing any `file:line`. If mtimes changed mid-review (the parent was still editing), say so in the report rather than silently citing stale lines.
2. Verify each *previously cited* finding in current source and state "Resolved" with the line that fixes it. A finding is resolved only when the code path that produced it can no longer execute — a new test name is not evidence.
3. Hunt new blockers by category, not by reading order: data loss, idempotency/retry, timezone and local-date boundaries, user scoping, atomicity, default-value semantics, aggregation semantics, accessibility, responsive overflow.
4. Reproduce, don't assert. Each blocking finding gets executable evidence: a throwaway `/tmp/probe*.ts` run with `npx tsx` against the real store/domain module, or a live HTTP/browser probe. Anything that fails to reproduce is a "hypothesis", never a blocker.
5. Prove the negative where the user asked for it. "No overflow at 320/390/768/1440" and "no unauthorized read" are findings too, and cheap to verify.

See [references/release-approval-gate-review.md](references/release-approval-gate-review.md) for the probe recipes (in-memory store probes, cookie-jar → CDP session handoff, multi-viewport overflow scan), the recurring-schedule/auto-log defect catalog, and verdict formatting.

## Reporting style

When the user requests low token usage, keep citations exact and collapse repetitive requirements into compact tables. State audit/runtime limitations once, not under every row. Give details primarily for blockers, partial behavior, broken contracts, and architecture violations. Preserve the user’s required output order and exact labels.

For an inspection-first implementation request:
- Use the user's named sections as the report skeleton instead of adding a second generic hierarchy.
- For each domain, report only: existing reuse point, evidenced gap/root cause, minimum architectural change, and verification target.
- Do not repeat the full requirements or stream raw source/agent transcripts into the review response.
- Distinguish a confirmed root cause from a hypothesis; cite schema/data/handler evidence when claiming confirmation.
- Surface only scope-changing decisions, such as nullable relationship semantics, destructive retention policy, or real delivery transport versus an audited manual-send record.
- End with an explicit implementation gate when approval is required. The short chat response should contain the key root cause, decisions awaiting approval, verification status, and artifact link—not a duplicate of the full plan.

## Pitfalls

- Do not infer end-to-end completion from adjacent implementation.
- Do not classify an environment/setup failure as a product defect.
- Do not claim tests passed when only test source was inspected.
- Do not let frontend existence hide a mismatched or unregistered backend contract.
- Do not inflate percentages from file or route counts.
- Do not ask questions already answered by canonical repository documents.
- Audit-only means no formatting, generated report, migration, seed, build artifact, database, commit, or deployment changes unless separately authorized.
