# Turning stakeholder QA notes into a product improvement plan

Use when the input is a DOCX/PDF/manual test log containing a mix of successful checks, questions, apparent defects, and roadmap suggestions.

## Evidence reconciliation

For every note, classify it only after tracing the current implementation:

1. **Confirmed defect** — source/runtime evidence explains the reported breakage (for example, a dense chart with no narrow-layout strategy).
2. **Working but unclear** — the action and handler exist, but prerequisites or disabled-state reasons are hidden.
3. **Data prerequisite** — the feature renders only after real records exist; improve the empty state rather than inventing data.
4. **Configuration prerequisite** — setup such as a target, template, tenant, or table is missing; distinguish “not configured” from a valid zero.
5. **Roadmap suggestion** — useful adjacent capability, but not evidence that the tested feature is broken.
6. **Verified working** — preserve as regression coverage; do not turn every positive observation into new scope.

Do not repeat the stakeholder's uncertainty as a defect. A disabled button may already be correct: inspect its handler, `disabled` predicate, authorization, selected tenant/resource, and required form state. The improvement may be visible helper text linked with `aria-describedby`, not new business logic.

## Minimum report shape

- Executive summary: what is healthy and what needs attention.
- Compact evidence table: note → classification → source/runtime evidence → minimum action.
- Priorities: P0 defects, P1 clarity/testability, P2 operational extensions, decision-gated additions.
- Implementation tasks with likely paths and verification targets.
- Acceptance criteria that preserve all flows reported as working.
- Explicit implementation gate for read-only review work.

## Product rules that generalize

- Time-only operational metrics are ambiguous. Prefer relative age for scanning plus a complete timestamp and explicit timezone for auditability.
- “Unset” is not `0%`. Render configuration absence as its own state with a setup action.
- Empty analytics should state the exact qualifying record condition (for example, completed + paid), who can create it, and the next safe action.
- Avoid adding a field such as preparation time unless a real downstream decision consumes it (promise time, SLA, scheduling). Gate it rather than creating inert data.
- Prefer native responsive CSS and reduced label density before adding a chart dependency.

## Verification

For responsive findings, name exact desktop/tablet/mobile widths and require no page-wide horizontal overflow at 100% zoom. For state clarity, test initial, prerequisites-satisfied, successful, empty, and populated states. When the user expects production delivery later, include rebuild/restart, deployment, public E2E, changelog, commit, and push as exit criteria—but do not perform them during an audit-only turn.
