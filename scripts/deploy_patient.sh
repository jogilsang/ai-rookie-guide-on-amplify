#!/usr/bin/env bash
# Deploys the patient board twice to the preview environment, renaming a column in between.
# Run once on an empty preview backend. Prints the two permanent deployment URLs.
set -euo pipefail
# The apps live in Tokyo. Without this, a shell set to another region silently creates a second app there.
export AWS_REGION=ap-northeast-1
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/patient"
M2=20261225000100_rename_customer.sql
rm -f "migrations/$M2"
get() { aws amplifygen3 backend info --app ai-rookie-guide --env preview --query "$1" --output text; }
last_url() {
  local id; id=$(aws amplifygen3 deployment get -e preview --query DeploymentId --output text)
  echo "https://$id--ai-rookie-guide.amplify.app"
}
mkdir -p dist
# First pass creates the preview backend so that its URL and key exist.
[ -f dist/index.html ] || echo '<!doctype html><p>setting up</p>' > dist/index.html
aws amplifygen3 deploy -e preview --prebuilt dist >&2
node "$ROOT/scripts/build_patient.mjs" 1 "$(get BackendUrl)" "$(get PublishableKey)"
aws amplifygen3 deploy -e preview --prebuilt dist >&2
V1=$(last_url)
cp "v2_migration/$M2" migrations/
node "$ROOT/scripts/build_patient.mjs" 2 "$(get BackendUrl)" "$(get PublishableKey)"
aws amplifygen3 deploy -e preview --prebuilt dist >&2
V2=$(last_url)
printf '{ "v1": "%s", "v2": "%s" }\n' "$V1" "$V2" | tee "$ROOT/school/src/patient.json"
