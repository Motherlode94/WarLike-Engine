# MESHY.CERT.01 — Converted GLB certification

Status: **executed on 12 December 2026 — 75 of 75 PASS_AUTOMATED**, thumbnail-level visual review done. Final certification is still open: see "Remaining manual and independent checks".

## Results actually obtained (12 December 2026)

Environment: engine `main` @ `1acd6762` (full checkout, `npm run build:runtime` produced no diff); harness from this branch @ `81640355` plus the two-regex fix below; Node v22.23.5; Playwright 1.62.1; Google Chrome for Testing 158.0.8127.107, headless shell, SwiftShader software WebGL; Linux, 2 CPU cores, no GPU. `main` has moved since (`4383f526` at the time of writing); the run was not repeated on it.

### Harness fix required before it could run

The script as committed did not parse (`SyntaxError: Unexpected token ','` at line 80). Two regular expressions were double-escaped:

- line 78 `/\\.fbx$/i` → `/\.fbx$/i`. As written it was valid but could never match, so the "no FBX in the export" check was inert.
- line 80 `/^\\.\\//` → `/^\.\//`. This one was the syntax error.

Nothing else in the script was changed.

### Automated run

All 15 invocations (offsets 0 to 70, five records each, sequential) exited 0. Per-batch reports are in `docs/validation/meshy-cert01/batches/`, the aggregate in `docs/validation/meshy-cert01/results.json`.

| Check | Result |
|---|---|
| Records resolved from the catalogue | 75 of 75, 75 unique IDs |
| Editor, Play and offline Web export stages | 225 of 225 `ready`, `textureStatus: complete`, all textures loaded, no renderer warning |
| Triangles | identical in the three contexts for every model; 716,732 in total |
| Materials, image-byte hashes, UV hashes | identical in Editor, Play and export for every model |
| Play/Stop | authored entities restored for every model |
| Export | no FBX in the exported tree; exported GLB byte-identical to its source for every model |
| Page errors, HTTP errors on GLB | none |
| Textures per model | 53 models with 3, 17 with 1, 5 with 4 |

### Visual review

The 225 screenshots were assembled into five contact sheets (`docs/validation/meshy-cert01/meshy-cert01-planche-1.png` to `-5.png`, one row per model: Editor, Play, export) and each sheet was inspected. Every model is visible and textured in the three contexts; no fallback cube, no missing texture.

This review is at thumbnail size and was **not** made against the original FBX references. Observations:

- Play and export screenshots are dark and small. The certificate scene has no light and frames the model at about a third of the picture height; 61 of the 150 Play and export screenshots have under 1 % of non-background pixels. They prove presence, not material fidelity.
- The models do not share a forward axis. Ten appear end-on to the certificate camera while the others appear side-on: light-recon-4x4, m2-bradley-ifv, recovery-repair-vehicle, aircraft-carrier, guided-missile-destroyer, at4-rocket-launcher, drum-squad-machine-gun, tactical-assault-rifle, combat-tactical-shotgun, compact-smg-pdw. The conversion keeps the orientation of each Meshy source.
- The full-size screenshots (225 PNG, 12.5 MB) are not committed; they were handed to the owner as an archive.

### Independent checks completed

- **Source PNG fidelity** (done at conversion time, outside this harness): every embedded image of the 75 GLB was compared pixel by pixel with its source PNG — base colour, normal and emission directly, roughness against the green channel and metallic against the blue channel of the metallic-roughness image. Zero difference; all embedded images are PNG at source resolution.
- **Skeletons**: none of the 75 converted GLB has a skin or an animation. The 16 converted characters are static T-pose meshes.
- **HTTP 404**: the two 404 reported earlier were `./assets/characters/scout.svg` and `./assets/characters/soldier.svg`, requested by `js/core/renderer.js` line 49 at module load. They were missing only from the partial working copy used at the time (assets outside `assets/free/warlike/` were not checked out). On a full checkout the editor loads and opens a 3D project with a converted model without any failed request.
- **"Floating characters"**: not reproduced as such. Characters created through `prefab3d()` are 0.25 m *below* the starter terrain surface, like every other model, native or converted; the editor's surface placement puts all 36 characters at 0.25 m. Reproducible report, measurements and captures: `docs/validation/meshy-cert01/placement/README.md`.

### Findings for the engine owner (not fixed here)

1. Objects created by `prefab3d()` without surface placement get `elevation3d: 0`, which is the underside of the starter terrain slab (top at 0.25 m). This harness creates its model that way.
2. `objectBounds3d()` enforces a minimum box of 0.25 m (width, depth) and 0.2 m (height) and the GLB is stretched per axis to fill it. Eleven catalogue models have an axis below it (ten converted weapons and the native FPV quadcopter); measured in Play, the pistol is drawn 0.26 m thick for 0.06 m in the catalogue. List: `docs/validation/meshy-cert01/placement/min-box-stretch.json`.
3. The nominal placement sizes of MESHY.05 are design estimates and remain to be reviewed.

## Run on a full checkout

```sh
npm ci
npm run build:runtime
node --test tests/meshy-realistic-assets.test.mjs
npx playwright install chromium
node scripts/test-meshy-cert01-browser.mjs 0 5
```

Repeat with offsets 5, 10, …, 70 (five records per invocation). Run sequentially, not in parallel. Each model gets its own fresh browser, scene and offline export. Stop and investigate failures before extending the run. No workflows are added or triggered intentionally. The helper uses Chromium software WebGL by default; real-device performance certification is separate.

Reports and three screenshots per ID are written beneath `.validation-tools/meshy-cert01/<offset>-<count>/`. Preserve the source commit and browser version alongside the reports. Do not reuse stale screenshots or treat missing reports as passing.

## Automated checks

- Resolve all 75 converted records from the actual catalogue; use the native catalogue prefab API in an isolated editor project.
- Wait for actual renderer diagnostics (ready, positive triangle count, no texture warnings) in Editor, Play and extracted offline Web player.
- Compare parsed material factors, image-byte hashes and UV hashes across all three contexts.
- Check Play/Stop restores the authored entities.
- Export through the production package helper; reject FBX files in the exported tree and compare the selected GLB byte hash with its source.
- Capture evidence in each context. A successful automated result is labelled PASS_AUTOMATED, not final certification.

## Remaining manual and independent checks

Status on 12 December 2026 is given in brackets.

- [Partly done: thumbnail review of all 225, not against the FBX references] Inspect all screenshots against the original FBX references; confirm actual model visibility, orientation, materials, framing and absence of fallback cubes. A ready diagnostic alone is insufficient visual evidence.
- [Not done] Check actual catalogue drag-and-drop, save/reopen, the editor ZIP-download UI, and representative existing projects. The harness uses the underlying prefab and packaging APIs, not those UI paths.
- [Done, see above] Independently compare original source PNG pixels with embedded PNGs (including packed metallic/roughness channels). GLB-to-GLB hashes alone do not prove source fidelity.
- [Not done: software WebGL only] Record hardware GPU, decoded texture memory, load timing and memory release on target devices separately. No performance threshold is asserted by this harness.
- [Confirmed: no skin, no animation in the 16 files] Keep the 16 converted characters static until rigging is independently certified. Do not attach semantic animations to unknown clips.
- [Done: `results.json`, no failure] Report all 75 unique IDs and reconcile failures or missing stages before calling the lot certified.

No production renderer, models, textures, source files, generated bundles, store or gameplay changes are part of this lot.
