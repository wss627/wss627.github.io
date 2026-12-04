#!/bin/sh
# CI build. Runs inside the pinned node:24 image (see .github/workflows/deploy.yml), the same
# base image as container/Dockerfile. Installs the dependencies, refreshes the YouTube view
# counts (needs network) and builds dist/. The refreshed src/data/youtube.json is used for this
# build only and is never committed back.
# The verify gate is not run here: npm ci runs dependency install scripts, so this step never
# sees the PRIVATE_PATTERNS secret. The workflow runs scripts/verify.mjs in a later step, in a
# separate container with no network and a read-only checkout.
#   sh scripts/ci-build.sh
# Exit codes: 0 ok, other values come from npm, refresh-youtube or astro build.
set -eu

npm ci --no-audit --no-fund

rc=0
node scripts/refresh-youtube.mjs || rc=$?
case "$rc" in
  0) ;;
  3) echo "::warning::refresh-youtube fetched no view count; building with the committed values" ;;
  *) echo "ci-build: refresh-youtube failed with exit $rc" >&2; exit "$rc" ;;
esac

npx astro build
