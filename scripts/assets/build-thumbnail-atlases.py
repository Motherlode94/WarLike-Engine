#!/usr/bin/env python3
"""Pack every assets/free/<vendor>/<pack>/previews/*.{png,webp} into lossless WebP sheets.

Why: Cloudflare Pages Free refuses deployments above 20,000 files, and one thumbnail per
model was ~7,800 files. Each pack now ships previews/atlas.json + previews/atlas-N.webp.
Catalog thumbnailUrl strings are unchanged; js/assets/thumbnail-atlas.js resolves them.

Rerunnable: loose images dropped into previews/ are merged with what the existing sheets
already hold, then the sheets are rebuilt and the loose files removed.
Usage: python3 scripts/assets/build-thumbnail-atlases.py [--keep-loose] [--pack <vendor>/<pack> ...]
--pack limits the run to the named packs (e.g. warlike/realistic-assets); the other packs are not rewritten.
"""
import json, math, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
COLUMNS = 10
PER_SHEET = 100
IMAGE_EXT = {'.png', '.webp', '.jpg', '.jpeg'}


def existing_items(previews):
    """Images already packed in this pack's sheets, as name -> RGBA Image."""
    index = previews / 'atlas.json'
    if not index.exists():
        return {}
    data = json.loads(index.read_text())
    sheets = [Image.open(previews / name).convert('RGBA') for name in data['sheets']]
    return {name: sheets[s].crop((x, y, x + w, y + h)) for name, (s, x, y, w, h) in data['items'].items()}


def build(previews, keep_loose):
    items = existing_items(previews)
    loose = sorted(p for p in previews.iterdir() if p.suffix.lower() in IMAGE_EXT and not p.name.startswith('atlas-'))
    for path in loose:
        items[path.name] = Image.open(path).convert('RGBA')
    if not items:
        return 0, 0
    names = sorted(items)
    cell_w = max(items[n].width for n in names)
    cell_h = max(items[n].height for n in names)
    for old in previews.glob('atlas-*.webp'):
        old.unlink()
    sheets, index = [], {}
    for s in range(math.ceil(len(names) / PER_SHEET)):
        chunk = names[s * PER_SHEET:(s + 1) * PER_SHEET]
        rows = math.ceil(len(chunk) / COLUMNS)
        sheet = Image.new('RGBA', (min(len(chunk), COLUMNS) * cell_w, rows * cell_h), (0, 0, 0, 0))
        for i, name in enumerate(chunk):
            image = items[name]
            x, y = (i % COLUMNS) * cell_w, (i // COLUMNS) * cell_h
            sheet.paste(image, (x, y))
            index[name] = [s, x, y, image.width, image.height]
        file = f'atlas-{s}.webp'
        sheet.save(previews / file, 'WEBP', lossless=True, method=6)
        sheets.append(file)
    (previews / 'atlas.json').write_text(json.dumps({'version': 1, 'sheets': sheets, 'items': index}, separators=(',', ':')) + '\n')
    if not keep_loose:
        for path in loose:
            path.unlink()
    return len(names), len(loose)


def main():
    keep = '--keep-loose' in sys.argv
    total = removed = packs = 0
    only = {sys.argv[i + 1].strip('/') for i, a in enumerate(sys.argv[:-1]) if a == '--pack'}
    for previews in sorted((ROOT / 'assets/free').glob('*/*/previews')):
        if only and previews.parent.relative_to(ROOT / 'assets/free').as_posix() not in only:
            continue
        count, loose = build(previews, keep)
        if count:
            packs += 1
            total += count
            removed += loose
    print(f'{packs} packs, {total} thumbnails in sheets, {removed} loose files packed')


if __name__ == '__main__':
    main()
