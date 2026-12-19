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

## Pitfalls

- Build success does not prove unrelated edits survived.
- `git status` after the run is insufficient unless compared with a saved preflight inventory.
- `git diff > file.patch` omits untracked files and needs separate handling.
- Never use `git add -A` for a surgical fix in a dirty workspace.
- If no exact recovery artifact exists, disclose the loss and ask before reconstructing or releasing.

See [references/dirty-worktree-preservation.md](references/dirty-worktree-preservation.md) for commands and recovery steps.
