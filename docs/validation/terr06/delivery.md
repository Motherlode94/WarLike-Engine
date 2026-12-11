# TERR.06 — Montagnes, régions froides et neige

Branch `feat/terr06-alpine-surfaces-20261211`, based on TERR.05 `f7f4d13bb9c2d25ce41ec48ba904f32a0b7bed46`. This branch requires TERR.05's padded atlas integration. No PR is opened at the owner's request.

11 original surface families: alpine rock, snowy rock, fresh snow, packed snow, slush, ice, permafrost, tundra, frozen soil, scree and mountain path. Two sets of 16 cardinal transitions: rock/snow and soil/ice. Physical mountains and cliffs are independent of these surfaces.

## Actual delivery

- 88 PBR PNGs: 11 profiles × 2 resolutions (512 master / 256 optimized) × Albedo, OpenGL Normal, Height, ORM. Roughness, ambient occlusion and metallic are packed in ORM G/R/B, not duplicated as separate files. Height is normalized 8-bit data and is not displacement. AO is a local cavity approximation, not measured occlusion.
- 6 PNG atlases: top-down, 2:1 iso and side material swatches, each at 64/32 px/m. Each contains 44 variant frames and 32 transition frames. 228 frames per resolution, 456 representations of 228 stable IDs. Master top/side: 272×1292; iso: 528×1292. Optimized top/side: 144×684; iso: 272×684. Two-pixel extrusion, pixel rectangles and UVs.
- 22 glTF 2.0 sample GLBs (two triangles each), one per profile/resolution, using the external PNGs and a repeating sampler. These are neutral material samples without collision or physical relief. Existing prefab data supplies the no-collision defaults; no renderer change.
- One packed WebP preview sheet and index, plus an original [contact sheet](../../../assets/free/warlike/alpine-surfaces/contact-sheet.webp).
- Exact bytes, file count and decoded atlas storage estimates: [delivery.json](delivery.json). All files and hashes: `assets/free/warlike/alpine-surfaces/manifest.json`.

## Executed tests and evidence

[File checks](files-report.json) validate all 88 maps, 22 GLBs and six atlases, their hashes and dimensions. Every opposite texture edge is equal, same-profile variants share their boundary pixels, and all compatible cardinal transition edges match exactly. Maximum normal vector quantization error: 0.006637. The glTF maps use sRGB albedo, linear data and OpenGL normals.

[Targeted tests](targeted-tests.log): 17/17 passed. [Final prefab/contract checks](prefab-tests.log): 4/4 passed, including non-colliding creation through the actual prefab factory. The final Node-only file and integration checks also passed ([log](node-only-tests.log)); npm test requires no Python packages. Both typecheck configurations passed ([log](typecheck.log)). [Full suite](full-tests.log): 2447/2451 passed; the same four art-regeneration failures already reproduced on the unchanged TERR.05 base remain outside this lot.

[Browser report](browser-report.json): actual Project Assets preview, mouse drag, empty map, mouse painting, saved-project reopening, automatic cardinal transition data, top and Gaia-compatible iso rendering, Play/Stop restoration, and actual 2D ZIP. Pixel signature agrees between Scene, Play, reopen and exported player. A second actual ZIP tests three representative 256 px material samples in 3D. Base Color, Normal, metallic/roughness and AO all finish loading in Scene, Play and exported game, with no material warnings, page errors or WebGL errors. The 3D test uses software Chromium, 1200×800, the existing legacy quality profile and shadows disabled. No renderer or artistic geometry alteration was used for this test.

Actual captures: [2D Scene](scene.png), [2D Play](play.png), [2D export](export.png), [PBR Scene](pbr-scene.png), [PBR Play](pbr-play.png), [PBR export](pbr-export.png). These are not generated concept illustrations.

## Limits and integration readiness

Partial certification: the tested paths above have evidence. All 11 material files were checked, but only three representative optimized material samples were rendered in the browser. Hardware-GPU, high/ultra quality, arbitrary historical projects and large-world performance remain untested. Memory totals are raw RGBA image estimates, not measured GPU/process peaks. Only referenced surface PNGs/GLBs enter Web exports, verified by unit and archive tests; no unused editions or thumbnail sheets are included.

Gaia 2D uses the shared TileMap draw path. Gaia 3D still paints vertex colors; it cannot yet consume these maps as terrain splat/PBR textures. The Height PNGs do not sculpt terrain, and side frames do not include platform tops/caps. Wetness, tint and UV-repeat settings in the source material descriptor are offline authoring parameters; the engine Inspector's existing GLB tint/roughness/metallic controls apply to sample models. No claim is made for a new material document importer.

Rebuild with:

```sh
python scripts/assets/terrain-surface-families.py scripts/assets/terr06-alpine.json
python scripts/assets/check-terrain-surface-family.py alpine-surfaces
npm run build:runtime
WARLIKE_CHROMIUM=/path/to/chromium node scripts/test-surface-family-browser.mjs alpine-surfaces
```

Changes: new generic offline family generator and validator, generated modular 3D/2D collections, optional transition definitions copied into new TileMaps, family-aware selective export, manifests, tests and proof files. Existing frame IDs, saved maps and data URLs are preserved. No AUTH/SCRIPT/AN changes, CI workflows, Cloudflare/R2 actions, or committed player bundle.
