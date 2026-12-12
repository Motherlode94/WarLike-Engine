#!/usr/bin/env bash
# Provision OS dependencies separately: never kill apt/dpkg halfway through a transaction.
set -euo pipefail
export PLAYWRIGHT_DOWNLOAD_CONNECTION_TIMEOUT=120000
config=/etc/apt/apt.conf.d/99-warlike-ci-retries
apt_sources=''
cleanup() {
  sudo rm -f "$config"
  if [[ -n "$apt_sources" ]]; then rm -rf -- "$apt_sources"; fi
}
trap cleanup EXIT
config_text=$(printf '%s\n' 'DPkg::Lock::Timeout "180";' 'Acquire::Retries "3";' 'Acquire::http::Timeout "60";' 'Acquire::https::Timeout "60";')
if [[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_OS:-}" == Linux ]]; then
  # Chromium OS dependencies do not require Microsoft's Ubuntu product feed.
  # Use a temporary APT source view, preserving every other source and signature setting.
  apt_sources=$(mktemp -d)
  chmod 755 "$apt_sources"
  python3 - "$apt_sources" <<'PY'
import pathlib, re, sys
root = pathlib.Path('/etc/apt')
out = pathlib.Path(sys.argv[1])
parts = out / 'sources.list.d'
parts.mkdir()
blocked = re.compile(r'https?://packages\.microsoft\.com/ubuntu/[^/\s]+/prod/?$', re.I)

def list_text(text):
    return ''.join(line for line in text.splitlines(keepends=True)
                   if not (re.match(r'^\s*deb(?:-src)?\s', line) and
                           any(blocked.fullmatch(token) for token in line.split('#', 1)[0].split())))

def deb822_text(text):
    result = []
    for stanza in re.split(r'\n[ \t]*\n', text):
        match = re.search(r'^URIs:[ \t]*([^\n]*(?:\n[ \t]+[^\n]*)*)', stanza, re.I | re.M)
        if match:
            uris = match.group(1).split()
            kept = [uri for uri in uris if not blocked.fullmatch(uri)]
            if uris and not kept:
                continue
            if kept != uris:
                stanza = stanza[:match.start()] + 'URIs: ' + ' '.join(kept) + stanza[match.end():]
        if stanza.strip():
            result.append(stanza.rstrip('\n'))
    return '\n\n'.join(result) + '\n' if result else ''

main = root / 'sources.list'
(out / 'sources.list').write_text(list_text(main.read_text()) if main.is_file() else '')
for src in sorted((root / 'sources.list.d').glob('*')):
    if src.is_file() and src.suffix in ('.list', '.sources'):
        transform = list_text if src.suffix == '.list' else deb822_text
        (parts / src.name).write_text(transform(src.read_text()))
PY
  config_text+=$'\n'$(printf 'Dir::Etc::sourcelist "%s/sources.list";\nDir::Etc::sourceparts "%s/sources.list.d";\n' "$apt_sources" "$apt_sources")
fi
printf '%s\n' "$config_text" | sudo tee "$config" >/dev/null
# Retry completed dependency installs only; never interrupt apt/dpkg.
for attempt in 1 2 3; do
  if npx --no-install playwright install-deps chromium; then break; fi
  if [[ "$attempt" == 3 ]]; then
    echo "::error::Chromium OS dependencies failed after three attempts"
    exit 1
  fi
  echo "::warning::Chromium OS dependency attempt $attempt failed; retrying"
  sleep "$((attempt * 15))"
done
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
