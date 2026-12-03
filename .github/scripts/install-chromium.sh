#!/usr/bin/env bash
# Retry provisioning only; never retry or suppress test assertions.
set -euo pipefail
export PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000
for attempt in 1 2 3; do
  if timeout 8m npx --no-install playwright install --with-deps chromium; then
    exit 0
  fi
  if [[ "$attempt" == 3 ]]; then
    echo "::error::Chromium provisioning failed after three attempts"
    exit 1
  fi
  echo "::warning::Chromium provisioning attempt $attempt failed; retrying"
  sleep "$((attempt * 15))"
done
