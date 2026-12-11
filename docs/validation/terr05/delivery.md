# TERR.05 delivery — 2026-12-11

Branch: `feat/terr05-atlas-production-20261211`. Base: `0fb248c43e34433b8a31fcb3a59434a8201cb03a` (origin/main, including Animator #707). Exact resource totals and decoded-memory estimates are in [delivery.json](delivery.json). Commit SHA is reported on delivery, outside the commit itself.

72 PNG atlases, 36 per resolution, 1,152 frames per resolution. The 2,304 represented frames retain 1,152 stable IDs shared between editions. No loose surface PNGs: the true textures are packed in those atlases. Master 64 px/m: top/side 272×544, iso 528×544. Optimized 32 px/m: top/side 144×288, iso 272×288. Each frame has 2 px extrusion padding. Packed previews: one 1024×1152 WebP sheet plus its index; original biome contact sheet at the asset root.

## Executed evidence

- [Browser report](browser-report.json): actual Project Assets WebP thumbnail, real HTML drag to Scene, empty map, mouse painting, top and Gaia-compatible iso drawing, Play/Stop restoration, saved project reopening, real ZIP export on a separate route. Identical pixel signature (3708918026; 74,752 opaque pixels) in Scene, Play, reopened scene and exported bundle. ZIP: 44,109,249 bytes; only the two used ground-atlas PNGs included. No page errors or failed terrain requests.
- [Scene](scene.png), [Play](play.png), [exported game](export.png): actual browser captures, not illustrative renders.
- [Targeted unit tests](targeted-tests.log): 32/32 passed, covering all published PNG hashes, bounds, UVs, border pixels, paired variant edges, WebP hashes, legacy grid crops, frame crops, collision neutrality, URL validation, JSON roundtrip, exported dependencies, TileMap painting/terrains and repository preview conventions.
- [Legacy browser](legacy-browser.log): 9 checks passed, including mouse strokes, fill, eraser, Undo/Redo, save/reload/reopen and a Rigidbody landing on an older embedded-grid terrain.
- [Gaia 3D regression](gaia-3d-report.json): actual sculpt brush modifies saved heightfield, revision increments, no WebGL/page error. It does not test PNG splat mapping.
- [Typecheck](typecheck.log): both TypeScript configurations passed.
- [Final full suite](unit-tests-final.log): 2,445/2,449 passed. The four unrelated art-regeneration checks fail identically on the untouched base; see [baseline proof](main-art-baseline-confirmed.log). All TERR and integration tests passed.

## Certification scope and remaining limits

File validity, catalogue discovery, rectangular crop/border correctness, top/iso projection, tested editor actions and Scene/Play/Web parity have evidence above. Legacy embedded atlases retain their old draw coordinates; no project storage migration is needed. The legacy 2D save/reopen and Gaia 3D brush paths were exercised; arbitrary old projects are not universally certified.

Memory estimates are raw RGBA image storage (not measured process/GPU memory): 27,992,064 bytes for all 64 px/m atlases; 7,741,440 for all 32 px/m atlases. Largest master: 1,148,928 bytes. The renderer requests images on demand with asynchronous decoding and keeps at most 16 image-cache entries. This is not a GPU stress benchmark; large scrolling worlds and fractional zooms still need broader visual/performance review.

Same-surface variants share exact top/side boundary pixels. Iso tiles preserve transparent 2:1 footprints and passed the tested actual rendering; arbitrary fractional transforms and cross-surface transitions are not certified. Side assets are material swatches, without platform tops/caps. Gaia 3D PBR/splat texture assignment is unsupported by the current vertex-color renderer. Atlas replacement is refused when it would reinterpret painted cells, terrain definitions or saved patterns. Missing PNGs produce an explicit TileSet load error.

Changed areas: atlas source/generator, offline WebP/catalog generation, modular collection, generic source-rectangle loader, TileMap crop path, atlas creation in Scene/Hierarchy, TileSet picker/drop and preview crop, export asset selection, generated collection/player/runtime manifests, tests and these proofs. No AUTH/SCRIPT/AN changes, CI workflows, Cloudflare/R2 operations or committed player bundle. These surfaces are ready for review as a branch; this is a partial certification, not a blanket engine certification.
