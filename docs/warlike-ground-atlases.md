# TERR.05 — Published ground atlases

Generate with:
```sh
node --test tests/warlike-ground-atlas.test.mjs
node scripts/assets/build-warlike-ground-atlases.mjs --ppm=64
node scripts/assets/build-warlike-ground-atlases.mjs --ppm=32
node scripts/assets/build-warlike-ground-atlas-catalog.mjs
npm run build:runtime
```

Per resolution: 12 biomes × 3 views × 8 surfaces × 4 variants = 1152 frames in 36 RGBA PNG atlases. Both 64 and 32 px/m editions are committed (72 PNGs). Each atlas packs 32 frames with 2 pixels of edge padding, explicit source rectangles and UVs. Side and top are square material swatches; iso is a transparent 2:1 diamond projected from the same material field. Side swatches are not platformer edge/cap tiles. The manifest contains pixel bounds, world size, anchor, seed and atlas SHA-256. The 32 px edition samples the same field, not a filtered mipmap. Variant interiors differ; borders share the same periodic base field. This changes previously unpublished pixels, preserving every frame ID and the original source profiles.

No buildings, objects, vegetation sprites, shadows or game geometry are baked in. Distinct surface families are not interchangeable Wang tiles: their transitions remain separate work. Normal, height and ORM data belong to TERR.04, not these albedo atlases.

Project Assets discovers the generated `warlikeGroundAtlasSprites2d` collection automatically. Its thumbnails use the existing packed WebP resolver (`previews/atlas.json` + one sheet). Dragging an atlas to Scene/Hierarchy creates an empty, non-colliding TileMap. In TileSet, choose an atlas and click « Utiliser cet atlas », or drop its Project card there. Already painted atlas cells, terrain definitions and saved patterns are protected against replacement. Choose the matching rectangular or isometric grid first. Imported regular PNG grids and their data URLs still use their historical source coordinates.

The shared TileMap renderer reads the frame rectangle, excluding padding. Gaia 2D's Tilemap2D and isometric paths use it too. Gaia 3D currently uses vertex colors: applying these atlases as splat textures would need a separate renderer feature. No workaround or Cloudflare/R2 change is included. Web exports select referenced atlas PNGs only; previews and unused resolutions stay out.

See [delivery and evidence](validation/terr05/delivery.md). Regenerate PNGs, previews/catalog, then runtime manifests in that order. Python with Pillow is needed only for offline WebP preview generation. Never commit the rebuilt `js/runtime/player.bundle.js`.
