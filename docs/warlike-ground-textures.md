# TERR.02 — WarLike ground texture sources

96 procedural albedo profiles: 12 Gaia biomes × 8 surface families (ground, soil, dry, gravel, rock, sand, mud, path).

The source sampler uses periodic seeded noise and produces square, repeatable RGB textures without scene objects, roads with baked geometry, shadows or perspective. This is a first procedural color library, not a certified photorealistic or PBR material pack. A path is a repeatable ground material, not a road layout.

## Generate
From repository root, using Node.js:
```sh
node --test tests/warlike-ground-textures.test.mjs
node scripts/assets/build-warlike-ground-textures.mjs --size=2048
node scripts/assets/build-warlike-ground-textures.mjs --size=1024
node scripts/assets/build-warlike-ground-textures.mjs --size=512
```

Each command writes 96 PNG files and one size-specific JSON manifest with SHA-256, seed, dimensions and repeat metadata. The 2048, 1024 and 512 editions sample the same continuous function; they are not a filtered mip chain. Outputs are not committed in this initial source-only PR. Generate and review samples before asset publication. Texture mapping in Gaia, 2D atlases, normal/roughness maps, transitions, R2 offload and browser/export validation belong to subsequent integration lots.

No changes to saved scenes, engine rendering, runtime bundle or gameplay.
