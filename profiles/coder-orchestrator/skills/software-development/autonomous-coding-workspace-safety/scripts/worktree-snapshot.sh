#!/usr/bin/env bash
# Capture / verify a dirty-worktree baseline around an autonomous coding agent.
#
#   capture <repo> <snapdir>                    -> writes status + per-path hashes
#   verify  <repo> <snapdir> <task-path>...     -> exit 1 if anything unowned changed
#
# Hashes every tracked-dirty, staged, and untracked file so the compare is
# content-exact and never depends on parsing `git status` output by eye.
set -euo pipefail

mode=${1:?usage: worktree-snapshot.sh capture|verify <repo> <snapdir> [task paths...]}
repo=${2:?repo required}
snap=${3:?snapdir required}
shift 3 || shift $# 2>/dev/null || true

# NUL-safe inventory: "XY<space>path\0"
inventory() {
  git -C "$repo" status --porcelain=v1 -z --untracked-files=all |
    tr '\0' '\n' | sed '/^$/d'
}
# path -> sha256, plus a marker for deleted / untracked
fingerprint() {
  local entry=$1 path=${1:3}
  path=${path#\"}; path=${path%\"}
  if [ -f "$repo/$path" ]; then
    printf '%s  %s  %s\n' "$entry" "$(sha256sum "$repo/$path" | cut -d' ' -f1)" "$path"
  else
    printf '%s  MISSING  %s\n' "$entry" "$path"
  fi
}

case $mode in
capture)
  mkdir -p "$snap"
  git -C "$repo" rev-parse HEAD >"$snap/head"
  inventory >"$snap/status.raw"
  : >"$snap/fingerprint"
  while IFS= read -r entry; do fingerprint "$entry" >>"$snap/fingerprint"; done <"$snap/status.raw"
  # binary-safe patch as a second recovery channel (tracked only)
  git -C "$repo" diff --binary >"$snap/tracked.patch"
  git -C "$repo" diff --cached --binary >"$snap/staged.patch"
  echo "captured $(wc -l <"$snap/status.raw") dirty paths at $(cat "$snap/head") into $snap"
  ;;
verify)
  [ -f "$snap/fingerprint" ] || { echo "no snapshot at $snap" >&2; exit 2; }
  : >"$snap/fingerprint.now"
  while IFS= read -r entry; do fingerprint "$entry" >>"$snap/fingerprint.now"; done < <(inventory)
  # drop task-owned paths from both sides, then require equality
  keep() { grep -vF -f <(printf '%s\n' "$@" | sed '/^$/d') "$1" || true; }
  if [ $# -gt 0 ]; then
    keep "$snap/fingerprint" "$@" >"$snap/a"; keep "$snap/fingerprint.now" "$@" >"$snap/b"
  else
    cp "$snap/fingerprint" "$snap/a"; cp "$snap/fingerprint.now" "$snap/b"
  fi
  if ! diff -q "$snap/a" "$snap/b" >/dev/null; then
    echo "UNOWNED WORKTREE CHANGE:" >&2
    diff "$snap/a" "$snap/b" >&2 || true
    exit 1
  fi
  echo "workspace intact: baseline preserved outside task paths"
  ;;
*) echo "unknown mode $mode" >&2; exit 2 ;;
esac
