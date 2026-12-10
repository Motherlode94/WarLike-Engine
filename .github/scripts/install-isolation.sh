#!/usr/bin/env bash
set -euo pipefail
sudo apt-get update && sudo apt-get install -y util-linux meson ninja-build pkg-config libcap-dev libselinux1-dev build-essential
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
curl --fail --location --retry 3 --proto '=https' -o bubblewrap.tar.xz https://github.com/containers/bubblewrap/releases/download/v0.13.1/bubblewrap-0.13.1.tar.xz
echo '0e85c8702248b8dd64144f594147553650cdd0e4c951690345faace79c217c4d  bubblewrap.tar.xz' | sha256sum --check
tar -xf bubblewrap.tar.xz
meson setup build bubblewrap-0.13.1 -Dman=disabled -Dbash_completion=disabled -Dzsh_completion=disabled -Dtests=false
meson compile -C build
sudo install -m 0755 build/bwrap /usr/local/bin/bwrap
/usr/local/bin/bwrap --version
/usr/local/bin/bwrap --help | grep -- --disable-userns
echo /usr/local/bin >> "$GITHUB_PATH"

/usr/local/bin/bwrap --unshare-all --unshare-user --disable-userns --new-session --die-with-parent --cap-drop ALL --ro-bind /usr /usr --ro-bind /bin /bin --ro-bind /lib /lib --ro-bind /lib64 /lib64 --proc /proc --dev /dev -- /bin/true

