#!/usr/bin/env bash
# Snapshot a working tree so a review verdict cites a fixed artifact, not a moving target.
# Usage: review-snapshot.sh <repo-dir> [extra paths...]
# Prints a manifest (path + mtime + hash) suitable for pasting into a review report.
set -euo pipefail

repo="${1:?usage: review-snapshot.sh <repo-dir> [paths...]}"
shift || true
paths=("$@")
if [ ${#paths[@]} -eq 0 ]; then paths=(server src tests); fi

cd "$repo"
dest="/tmp/review-snap-$(date +%Y%m%d%H%M%S)"
mkdir -p "$dest"

echo "== manifest @ $(date -u +%Y-%m-%dT%H:%M:%SZ) =="
find "${paths[@]}" -type f \( -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.jsx' \
  -o -name '*.go' -o -name '*.py' -o -name '*.sql' -o -name '*.json' \) \
  -not -path '*/node_modules/*' -printf '%T@ %p\n' 2>/dev/null \
  | sort -k2 | while read -r _ p; do
      printf '%s  %s  %s\n' "$(date -u -d "@$(stat -c %Y "$p")" +%Y-%m-%dT%H:%M:%SZ)" \
        "$(md5sum "$p" | cut -d' ' -f1)" "$p"
    done | tee "$dest/manifest.txt"

cp -r "${paths[@]}" "$dest/" 2>/dev/null || true
echo
echo "snapshot: $dest"
echo "Review $dest, not the live tree. Re-run this to confirm stability:"
echo "  md5sum \$(find ${paths[*]} -type f | sort) | md5sum"
