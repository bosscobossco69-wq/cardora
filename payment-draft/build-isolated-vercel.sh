#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
npx --yes esbuild@0.25.12 payment-draft/isolated-vercel-entry.ts \
  --bundle --platform=node --format=cjs --target=node20 \
  --banner:js='// Generated from payment-draft/isolated-vercel-entry.ts. Do not edit by hand.' \
  '--outfile=api/isolated/[action].js'
