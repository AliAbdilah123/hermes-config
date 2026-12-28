---
name: autonomous-coding-workspace-safety
description: Preserve unrelated work when delegating code changes to autonomous coding agents in dirty repositories.
---

# Autonomous Coding Workspace Safety

Use whenever Codex or another autonomous coding agent will modify a repository that is not clean.

## Core rule

A prompt saying “preserve existing changes” is not a backup. Capture exact recoverable state before launch, then verify it before release.

## Workflow

1. Inventory tracked, staged, and untracked changes before delegation.
2. Save tracked and staged binary-safe patches outside the repository using unique temporary paths.
3. Preserve important untracked files separately; Git diffs do not include them.
4. Give the agent a narrow task, explicit allowed files where practical, and prohibit reset/restore/checkout/clean/stash operations.
5. After completion, compare the original dirty-file inventory and exact diffs before running release steps.
6. If unrelated work disappeared, stop. Restore from the exact snapshot; do not recreate it from an agent’s prose summary.
7. Stage explicit task paths only. Review the staged diff before commit.
8. Build, test, deploy, and report success only after workspace integrity is confirmed.

## Explicit current-checkout overrides

When a user explicitly requires implementation in the current branch or checkout, do not keep negotiating for a worktree. Treat the instruction as a narrow workspace-location override and preserve safety operationally:

1. Capture binary-safe tracked/staged patches and the untracked-file inventory outside the repository before delegation.
2. Record whether intended task files were already dirty.
3. Constrain the coding agent to explicit task paths and prohibit branch switching, `reset`, `restore`, `checkout`, `clean`, `stash`, staging, and committing.
4. Afterward, exclude task paths and compare the remaining tracked diff byte-for-byte with the snapshot; separately compare the untracked inventory.
5. Keep deployment scope separate: current-checkout implementation does not authorize production deployment, and a dirty-checkout build is not a clean release artifact.

Proceed after one concise acknowledgement; do not repeatedly ask for the same worktree permission.

## Pitfalls

- Build success does not prove unrelated edits survived.
- `git status` after the run is insufficient unless compared with a saved preflight inventory.
- `git diff > file.patch` omits untracked files and needs separate handling.
- Never use `git add -A` for a surgical fix in a dirty workspace.
- If no exact recovery artifact exists, disclose the loss and ask before reconstructing or releasing.
- **`--porcelain=v1 -z` is NUL-separated.** Parse it with `split('\0')` / `tr '\0' '\n'`. Splitting it by newline, or slicing a fixed status prefix (`l[3:]`) off each entry, fabricates phantom "lost" and "added" paths and makes a clean run look like data loss. If the diff shows impossible names, fix the parser before trusting any conclusion.
- The verdict is always a set difference (`before − after − task paths`). Compute it in code; never eyeball `git status` and call it verified.
- Prefer per-path content hashes over a combined `git diff` blob for the before/after comparison — a patch cannot distinguish "untouched" from "recreated with the same text".
- A coding agent's verification report is a self-report. Re-run the claimed test/build/lint commands yourself before staging or releasing.
- The byte-exact compare only covers paths that were already dirty; clean tracked files are protected by the delegation prompt, not by the snapshot.

Helper: `scripts/worktree-snapshot.sh capture <repo> <snapdir>` before delegation, `scripts/worktree-snapshot.sh verify <repo> <snapdir> <task-path>...` after — verify exits non-zero listing every unowned change.

See [references/dirty-worktree-preservation.md](references/dirty-worktree-preservation.md) for commands and recovery steps.
