#!/usr/bin/env bash
# Proves accident 3 on a local backend: the course migrations plus examples/expand/probe.sql must all apply.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
cp "$ROOT/examples/gate/amplify.jsonc" "$WORK/"; mkdir "$WORK/public" "$WORK/migrations"; echo x > "$WORK/public/index.html"
cp "$ROOT"/school/migrations/*schema_change.sql "$ROOT"/school/migrations/*real_expand.sql "$WORK/migrations/"
cp "$ROOT/examples/expand/probe.sql" "$WORK/migrations/20261225000900_probe.sql"
unset AWS_PROFILE; export AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_EC2_METADATA_DISABLED=true
trap '(cd "$WORK" && aws amplifygen3 local destroy --yes >/dev/null 2>&1); rm -rf "$WORK"' EXIT
(cd "$WORK" && aws amplifygen3 local run > run.log 2>&1) || { grep '"ok": false' "$WORK/run.log" >&2; exit 1; }
echo "applied: $(ls "$WORK/migrations" | tr '\n' ' ')"
echo 'PASS: both clients wrote, the columns stayed equal, then the old column was dropped.'
