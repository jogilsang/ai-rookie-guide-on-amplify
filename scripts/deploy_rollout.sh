#!/usr/bin/env bash
# Version 1 goes live; broken version 2 is deployed but held back (auto-promote off, works on the Basic plan).
set -euo pipefail
# The apps live in Tokyo. Without this, a shell set to another region silently creates a second app there.
export AWS_REGION=ap-northeast-1
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/rollout"
E_=(--env production)
last() { aws amplifygen3 deployment list "${E_[@]}" --output json | node -e 'let s="";process.stdin.on("data",(d)=>(s+=d)).on("end",()=>{const j=JSON.parse(s);const a=j.deployments.slice().sort((x,y)=>String(y.CreatedAt).localeCompare(String(x.CreatedAt)));console.log(a[0].DeploymentId)})'; }
# Version 1 goes out with auto-promote on: on a brand-new app, promoting a held first deployment failed
# twice with "Alias routing was concurrently modified".
aws amplifygen3 env edit --auto-promote enable "${E_[@]}" >&2
node "$ROOT/scripts/build_rollout.mjs" 1; aws amplifygen3 deploy "${E_[@]}" --prebuilt dist >&2
aws amplifygen3 env edit --auto-promote disable "${E_[@]}" >&2
node "$ROOT/scripts/build_rollout.mjs" 2; aws amplifygen3 deploy "${E_[@]}" --prebuilt dist >&2
V2=$(last)
printf '{ "live": "https://ai-rookie-guide-rollout.amplify.app", "held": "https://%s--ai-rookie-guide-rollout.amplify.app" }\n' "$V2" | tee "$ROOT/school/src/rollout.json"
