#!/usr/bin/env bash
# Provision OS dependencies separately: never kill apt/dpkg halfway through a transaction.
set -euo pipefail
export PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000
config=/etc/apt/apt.conf.d/99-warlike-ci-retries
printf '%s\n' 'DPkg::Lock::Timeout "180";' 'Acquire::Retries "3";' 'Acquire::http::Timeout "60";' 'Acquire::https::Timeout "60";' | sudo tee "$config" >/dev/null
trap 'sudo rm -f "$config"' EXIT
npx --no-install playwright install-deps chromium
# Only downloads may be interrupted and retried; no apt process in this loop.
for attempt in 1 2 3; do
  if timeout 5m npx --no-install playwright install chromium; then
    exit 0
  fi
  if [[ "$attempt" == 3 ]]; then
    echo "::error::Chromium download failed after three attempts"
    exit 1
  fi
  echo "::warning::Chromium download attempt $attempt failed; retrying"
  sleep "$((attempt * 15))"
done
