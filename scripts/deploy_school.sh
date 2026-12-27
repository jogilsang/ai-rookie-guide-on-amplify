#!/usr/bin/env bash
# Tests, builds with the production backend values, and deploys the practice site.
set -euo pipefail
# The apps live in Tokyo. Without this, a shell set to another region silently creates a second app there.
export AWS_REGION=ap-northeast-1
# Without a local psql the deploy skips the security lint and still succeeds; let it pull the image instead.
export AWS_AMPLIFY_LINT_PULL=1
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/school"
get() { aws amplifygen3 backend info --app ai-rookie-guide --env production --query "$1" --output text; }
# A new app has no production backend yet: a placeholder deploy creates it, so that its address and key exist.
if [[ "$(get BackendUrl 2>/dev/null)" != https://* ]]; then
  mkdir -p dist && echo '<!doctype html><p>setting up</p>' > dist/index.html
  aws amplifygen3 deploy -e production --prebuilt dist --yes
fi
printf 'VITE_BACKEND_URL=%s\nVITE_PUBLISHABLE_KEY=%s\n' "$(get BackendUrl)" "$(get PublishableKey)" > .env.production
(cd "$ROOT" && npm test && npm run build)
aws amplifygen3 deploy -e production --prebuilt dist --yes
