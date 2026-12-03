#!/bin/sh
# CI build. Runs inside the pinned node:24 image (see .github/workflows/deploy.yml), the same
# base image as container/Dockerfile. Refreshes the YouTube view counts (needs network), then
# builds and runs the verify gate. The refreshed src/data/youtube.json is used for this build
# only and is never committed back.
#   sh scripts/ci-build.sh
# Exit codes: 0 ok, 1 the verify gate failed, other values come from npm or refresh-youtube.
set -eu

npm ci --no-audit --no-fund

rc=0
node scripts/refresh-youtube.mjs || rc=$?
case "$rc" in
  0) ;;
  3) echo "::warning::refresh-youtube fetched no view count; building with the committed values" ;;
  *) echo "ci-build: refresh-youtube failed with exit $rc" >&2; exit "$rc" ;;
esac

npm run verify
