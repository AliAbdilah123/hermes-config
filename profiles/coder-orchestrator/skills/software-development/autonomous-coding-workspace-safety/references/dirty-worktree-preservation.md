# Dirty worktree preservation recipe

## Capture before launch

```bash
git status --short > "$(mktemp /tmp/codex-status-XXXXXX)"
TRACKED_PATCH=$(mktemp /tmp/codex-tracked-XXXXXX.patch)
STAGED_PATCH=$(mktemp /tmp/codex-staged-XXXXXX.patch)
git diff --binary > "$TRACKED_PATCH"
git diff --cached --binary > "$STAGED_PATCH"
```

Record the generated paths. Inventory untracked files with `git status --short`; copy important untracked files to a unique temporary directory because patches do not contain them.

## Agent constraints

Include these constraints in the task:

- Preserve all pre-existing changes.
- Do not run `git reset`, `git restore`, `git checkout --`, `git clean`, or `git stash`.
- Modify only files needed for the reported issue.
- Do not commit or deploy until the orchestrator verifies workspace integrity.

## Postflight

1. Compare current `git status --short` to the saved inventory.
2. Inspect every pre-existing dirty file’s current diff.
3. Inspect the task diff independently.
4. If a pre-existing diff vanished, stop and selectively restore its hunks from the saved patch.
5. Stage only task files and inspect `git diff --cached` before commit.

Do not accept an agent’s statement that it “never edited that file” as proof. Build tools, cleanup commands, or another concurrent process can still alter workspace state; the snapshot is the evidence and recovery mechanism.
