# Reviewing a delegated implementation diff

Use when a coding agent (Codex, Claude Code, a subagent) implemented a feature and reported green tests. A clean exit code and a tidy summary prove the agent ran, not that it built the right thing. The delegated diff is unreviewed code, and the failures below are the ones that survive an agent's own test suite because the agent wrote the tests to match what it built.

## 1. Divergence from an existing code path

The highest-yield bug class. When the task adds a shortcut to an action that already exists — a quick-log button beside the full submit form, bulk import beside single create, a "apply defaults" path beside a manual editor — the agent tends to write the new path from scratch with *simpler* semantics than the original.

Real instance: the Today card's Submit already deleted the same day's criterion log before writing the replacement, so it stayed idempotent. The new quick-default path just looped `POST` calls, appending duplicate criterion rows on every tap, while the same-day replacement rule silently disappeared.

Procedure:

1. Locate the existing handler the new code is supposed to shortcut, and read both side by side.
2. Enumerate the invariants only the old one honours: replace-vs-append, cross-day preservation, ordering, dedupe, guard flags, error rollback ordering.
3. Confirm the new path honours each one, or that dropping it was a deliberate, stated decision.
4. Put "mirror the existing `<handler>` semantics" in the delegation prompt; then verify it in the diff, not the summary.

## 2. The agent's tests encode the wrong contract

Tests written after the implementation assert what the code does. A duplicate-append bug arrives with a passing test asserting the duplicated payloads — it looks like coverage and is actually a spec for the bug.

Read the new assertions as a specification and ask whether that specification is correct. Then add the assertion the agent never wrote: replace-vs-append, cross-day/cross-record preservation, double activation, failure-path preservation. Keep TDD discipline for *your* correction: write the failing test first, watch it fail for the right reason, then patch.

## 3. Redundant affordances on one surface

The agent keeps the old control *and* adds the new one. In the expanded state the quick button was still rendered next to the full log button, so one card carried two same-verb actions with different write semantics. Walk every state the component can render — collapsed, expanded, loading, completed — not just the default one. Prefer hiding the shortcut while the detailed panel is open.

## 4. Verification ordering

Do not deploy on the agent's word:

```
git status --short && git diff --stat && git diff        # read it
npm test && npm run build                                # your own run
<screenshot/whatever interactive proof the feature needs>
```

Then commit and deploy. If a correction was needed, say so in the report and keep the diff attributable: agent work plus your patch, not a claim that the agent got it right.

## 5. Prompt shape that reduces the review load

- Name the files, the existing handler to mirror, and the untouchable untracked paths.
- Demand RED-before-GREEN with the exact failing test names, and the full-suite result.
- Require the failure-path behaviour (preserve existing entries when a write fails) as an explicit bullet — agents otherwise only implement the happy path.
- Ask for "no commit, no deploy" so the diff is yours to review and the deploy command stays in your hands.
