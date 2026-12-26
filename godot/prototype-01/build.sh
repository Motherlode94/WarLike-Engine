#!/usr/bin/env bash
# GODOT.01 — builds the Web prototype with the pinned Godot release. Nothing is installed system-wide.
# Usage: godot/prototype-01/build.sh <output folder> [work folder]
# Downloads (about 1.4 GB, once): the Linux editor and the export templates of the pinned version, from the
# official releases of godotengine/godot, checked against the SHA-512 sums published with the release.
set -euo pipefail
VERSION=4.7.2-stable
TEMPLATES=4.7.2.stable
out=$(realpath -m "${1:?output folder}"); work=$(realpath -m "${2:-${TMPDIR:-/tmp}/warlike-godot-$VERSION}")
here=$(cd "$(dirname "$0")" && pwd); base=https://github.com/godotengine/godot/releases/download/$VERSION
mkdir -p "$work" "$out"; cd "$work"
for file in SHA512-SUMS.txt "Godot_v${VERSION}_linux.x86_64.zip" "Godot_v${VERSION}_export_templates.tpz"; do
  [ -s "$file" ] || curl -sSL --fail --retry 3 -o "$file" "$base/$file"
done
grep -E "  Godot_v${VERSION}_(linux\.x86_64\.zip|export_templates\.tpz)$" SHA512-SUMS.txt | sha512sum -c -
[ -x "Godot_v${VERSION}_linux.x86_64" ] || unzip -q -o "Godot_v${VERSION}_linux.x86_64.zip"
# Only the Web templates are needed. HOME is redirected so the user's own Godot data is never touched.
export HOME="$work/home"; templates="$HOME/.local/share/godot/export_templates/$TEMPLATES"; mkdir -p "$templates"
[ -s "$templates/web_nothreads_release.zip" ] || unzip -q -o -j "Godot_v${VERSION}_export_templates.tpz" 'templates/web_*' 'templates/version.txt' -d "$templates"
project="$work/project"; rm -rf "$project"; cp -r "$here/project" "$project"
godot="$work/Godot_v${VERSION}_linux.x86_64"
"$godot" --headless --path "$project" --import >/dev/null 2>&1 || true
"$godot" --headless --path "$project" --export-release Web "$out/index.html"
ls -l "$out"
