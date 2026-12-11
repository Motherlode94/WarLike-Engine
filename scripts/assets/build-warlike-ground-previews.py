"""Encode lightweight previews and an original contact sheet from generated atlas pixels."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw

parser = argparse.ArgumentParser()
parser.add_argument('--root', default='assets/free/warlike/ground-atlases')
args = parser.parse_args()
root = Path(args.root)
previews = root / 'previews'
previews.mkdir(parents=True, exist_ok=True)
# Match the existing packed-thumbnail convention (no loose per-asset previews).
for old in previews.glob('*'):
    if old.is_file():
        old.unlink()
items = {}
sheet = Image.new('RGBA', (1024, 1152), (21, 30, 41, 255))
for manifest in sorted(root.glob('manifest-*.json')):
    data = json.loads(manifest.read_text())
    for atlas in data['atlases']:
        image = Image.open(root / atlas['file']).convert('RGBA')
        image.thumbnail((120, 120), Image.Resampling.LANCZOS)
        n = len(items)
        x, y = (n % 8)*128, (n // 8)*128
        sheet.alpha_composite(image, (x+(128-image.width)//2, y+(128-image.height)//2))
        items[Path(atlas['file']).stem+'.webp'] = [0, x, y, 128, 128]
sheet.save(previews / 'atlas-0.webp', 'WEBP', quality=82, method=6)
(previews / 'atlas.json').write_text(json.dumps({'version': 1, 'sheets': ['atlas-0.webp'], 'items': items}, indent=2)+'\n')

data = json.loads((root / 'manifest-64.json').read_text())
biomes = list(dict.fromkeys(a['biome'] for a in data['atlases']))
sheet = Image.new('RGB', (1100, 95 + len(biomes)*106), '#151e29')
draw = ImageDraw.Draw(sheet)
draw.text((24, 20), 'WARLIKE ORIGINALS / TERR.05 / 64 px/m', fill='white', font_size=23)
draw.text((24, 56), 'Ground surfaces only / top-down, isometric, side material swatches / 12 biomes', fill='#b9ccdb', font_size=15)
for row, biome in enumerate(biomes):
    top = next(a for a in data['atlases'] if a['biome'] == biome and a['view'] == 'top')
    image = Image.open(root / top['file'])
    y = 95 + row*106
    draw.text((20, y+32), biome, fill='white', font_size=18)
    for col, frame in enumerate(top['frames'][::4]):
        x = 170+col*112
        tile = image.crop((frame['x'], frame['y'], frame['x']+frame['width'], frame['y']+frame['height']))
        sheet.paste(tile.resize((76, 76), Image.Resampling.NEAREST), (x, y))
        draw.text((x, y+80), frame['surface'], fill='#b9ccdb', font_size=13)
sheet.save(root / 'contact-sheet.webp', 'WEBP', quality=88, method=6)
