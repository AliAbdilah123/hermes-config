# Scope the review to the code that actually changed

An independent review that reads the wrong diff is worse than no review: it returns APPROVED on
code it never opened, and that verdict is then cited as a release gate.

## Working-tree reviews must include untracked files

Feature work delegated to a coding agent usually lands as a mix of modified tracked files and
brand-new untracked packages/dirs. A review scoped to `--base origin/master` or the last commit
sees only the tracked half — new `internal/planner/`, `internal/pool/`, `internal/subagents/` and
the entire new JS/CSS can be invisible while the review still reports clean.

```
# correct: whole working tree, untracked included
codex exec review --uncommitted --dangerously-bypass-approvals-and-sandbox

# wrong: extra prose argument instead of the scope flag
codex exec review --uncommitted "review everything including untracked files"   # mis-parses
```

Before accepting a verdict, run `git status --porcelain=v1` and confirm every path in that list is
inside the review's scope. If the reviewer cannot be scoped to a path, review twice: once for the
tracked diff, once by prompting with the explicit file list of the untracked additions.

**Note:** the `codex` skill is bundled/protected; these invocation details live here instead of
there because they surfaced while using it for a release gate.

## Reading the verdict

Reviews run for minutes. `process(action="wait")` returns a rolling tail of file excerpts that says
nothing about the outcome; the findings and the final verdict appear only at the end. Always
`process(action="log", session_id=...)` after exit and read the whole thing. A wait buffer that
times out is not a failed review.

## Green tests say nothing about the defects review finds

A delegated implementation arrived with `go test ./...`, `go vet`, `go build`, `node --check`, and
`git diff --check` all green, and self-reported "no implementation blocker." Three review rounds on
that same tree produced eight real defects, none of which any of those commands could see:

| Class | Example found |
| --- | --- |
| Cancelled-context data loss | `FinishSubtask` reused the HTTP request ctx, so a client disconnect left the row `running` forever and every retry was rejected — including `force` |
| Silently dropped input | a `description` field accepted by the API and rendered in the form, persisted only for one item type |
| Miswired affordance | a button labelled "Dispatch to Hermes" POSTed `/triage`, creating duplicate proposals and an extra planner call |
| Bootstrap race | a deep link loaded a dependent panel before its prerequisite fetch resolved, showing a false empty state |
| Derived metric scope | summary cards computed from the *filtered* response, so selecting a tab zeroed the other counts |

Practical rules:

- Treat the implementer's summary as a claim list, not evidence. Re-run the commands yourself.
- Diff-read the new files for affordance-to-endpoint wiring specifically. Labels and handlers drift
  apart when a UI is built against an API in one pass: grep the handler, trace the URL it sends.
- For every list summary in a UI, check whether it is computed from a filtered or a full dataset.
- For every long-running write triggered by a request, check which context reaches the final
  status update.
- Ask the reviewer for severity ordering and act on P2+ before release; note P3s explicitly rather
  than silently dropping them.
