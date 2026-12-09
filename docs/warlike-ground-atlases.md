# TERR.05 — Ground atlas source pipeline

Generate with:
```sh
node --test tests/warlike-ground-atlas.test.mjs
node scripts/assets/build-warlike-ground-atlases.mjs --ppm=64
node scripts/assets/build-warlike-ground-atlases.mjs --ppm=32
```

Per resolution: 12 biomes × 3 views × 8 surfaces × 4 variants = 1152 frames in 36 RGBA PNG atlases. Each atlas packs 32 frames with 2 pixels of edge padding. Side and top are square material swatches; iso is a transparent 2:1 diamond projected from the same material field. Side swatches are not platformer edge/cap tiles. The manifest contains pixel bounds, world size, anchor, seed and atlas SHA-256. The 32 px edition samples the same field, not a filtered mipmap.

No buildings, objects, vegetation sprites, shadows or game geometry are baked in. Distinct seeds create artistic variants; seamless transitions between different variants are not guaranteed. Existing Gaia Canvas renderer and saved scenes are unchanged. This source-only delivery does not commit generated PNGs, integrate the atlas in the tilemap renderer, or certify play/export. Those steps and visual review remain necessary.
