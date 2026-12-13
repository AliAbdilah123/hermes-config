#!/bin/bash
# Interpose between an SDK and the managed runtime binary it spawns, so the
# runtime's stderr survives instead of being drained by the SDK transport.
#
# Usage:
#   chmod +x capture-child-stderr.sh
#   pass this path as the runtime's executable/runner option
#
#   const harness = await Harness.start({
#     stateDir: ..., sandbox: 'off',
#     executable: resolve('capture-child-stderr.sh'),
#   });
#
# Then run the probe and read $STDERR_LOG.
#
# NOTE: this uses an absolute path because most runtimes require the executable
# and state paths to be absolute. Edit REAL_BINARY for your package.

set -u
STDERR_LOG="${STDERR_LOG:-/tmp/hermes-probe/runtime-stderr.log}"
REAL_BINARY="${REAL_BINARY:-}"

if [ -z "$REAL_BINARY" ]; then
  echo "capture-child-stderr: set REAL_BINARY to the runtime binary path" >&2
  exit 127
fi

mkdir -p "$(dirname "$STDERR_LOG")"
printf '\n=== %s :: %s ===\n' "$(date -Is)" "$*" >>"$STDERR_LOG"

exec "$REAL_BINARY" "$@" 2>>"$STDERR_LOG"
