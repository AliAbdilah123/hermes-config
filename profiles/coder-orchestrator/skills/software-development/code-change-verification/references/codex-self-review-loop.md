# Reviewing your own uncommitted work with Codex

Scope the review with a flag, not with prose. `codex exec review` takes diff
selectors; a positional prompt in review mode does not narrow the diff and can burn a
long run reviewing the wrong range, or nothing:

```sh
# working tree vs HEAD, including untracked files
codex exec review --uncommitted --dangerously-bypass-approvals-and-sandbox

# branch vs base
codex exec review --base origin/main --dangerously-bypass-approvals-and-sandbox
```

Review runs take 3–10 minutes on a real diff. Launch with `background=true, pty=true,
notify_on_complete=true` and keep doing other verification work; the completion notice
brings the findings back. `process(action="wait")` in a loop just burns turns.

Run `codex exec review --help` when the installed build is unfamiliar — the review
subcommand's flags differ from `codex exec`'s.

## Findings are claims, not facts

Verify each citation against the current file before editing. A reviewer right 80% of
the time will still send you refactoring working code the other 20%.

Three real outcomes from one session on a single diff:

| Finding | Reality |
| --- | --- |
| "Paused pool wait is not cancellation-safe; `cond.Wait()` cannot be interrupted" | The code used a channel plus `select { case <-ctx.Done(): }` — already correct. Added a regression test; changed no production code. |
| "Dispatch button re-runs triage" | True, but an earlier fix round had already corrected it. Editing again would have reverted the fix. |
| "`Open()` downgrades a newer DB's `user_version`" | True and real — files had changed since the reviewer's snapshot, but this one was untouched. |

`grep` the exact line the finding cites before acting. If the code does not look like
the description, the finding is stale — say so and move on.

## Precedence: parent must not double-fix

Do not launch a delegated reviewer *and* a Codex review of the same tree and then act
on both reports independently — they overlap, and you will "fix" the same finding twice
or revert one fix while applying the other. Either finish one round before starting the
next, or diff your planned edits against findings you have already applied.

## Fix only what was cited

Feed the confirmed findings back as a narrow numbered list with the failing-test
requirement per item, and explicitly forbid refactors:

> Fix exactly these three confirmed review findings with strict TDD (failing test first,
> run it, confirm the failure, then minimal fix). (1) … (2) … (3) … Do not change
> anything else, no refactors, no new dependencies, no deploy/commit. Finish with
> `go test ./...`, `go vet ./...`, `go build ./cmd/...`, `node --check` on any changed
> JS, `git diff --check`.

Each extra edit is a new surface for the next pass to reject. And note which "findings"
to *decline* — an instruction to delete a control that is dead code is different from
an instruction to fabricate behavior behind it.

## Know when the finding means "delete", not "implement"

A settings toggle that is persisted, rendered, and read by nothing is not a missing
feature — it is a lie in the UI. Removing it from the schema defaults, the form, and
the live database is the correct fix; wiring up an untested auto-retry path to satisfy
a reviewer is not. Say which you chose and why in the changelog.
