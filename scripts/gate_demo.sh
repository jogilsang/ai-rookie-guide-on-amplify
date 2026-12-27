#!/usr/bin/env bash
# A migration that the lint passes and the gate blocks, then the fix. Needs Docker and the AWS CLI; no AWS credentials.
# Succeeds only if step 1 fails for the right reason (exit 1 with all four operations open) and step 2 passes.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
cp -R "$ROOT/examples/gate/amplify.jsonc" "$ROOT/examples/gate/migrations" "$WORK/"
unset AWS_PROFILE
export AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_EC2_METADATA_DISABLED=true

echo '== 1. the quick fix: "signed-in users may read and write"'
set +e; OUT="$(node "$ROOT/tools/gate.mjs" --dir "$WORK")"; CODE=$?; set -e
echo "$OUT"
[ "$CODE" = 1 ] && echo "$OUT" | grep -q 'read=LEAK  forge=LEAK  update=LEAK  delete=LEAK' \
  || { echo "expected the gate to find four leaks, got exit $CODE" >&2; exit 2; }
echo; echo '== 2. a second migration: only the owner'
cp "$ROOT"/examples/gate/fix/*.sql "$WORK/migrations/"
node "$ROOT/tools/gate.mjs" --dir "$WORK"
