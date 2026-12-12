# MESHY.CERT.01 — Converted GLB certification

Status: test harness prepared; **not executed**. No model is newly certified by this document.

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

- Inspect all screenshots against the original FBX references; confirm actual model visibility, orientation, materials, framing and absence of fallback cubes. A ready diagnostic alone is insufficient visual evidence.
- Check actual catalogue drag-and-drop, save/reopen, the editor ZIP-download UI, and representative existing projects. The harness uses the underlying prefab and packaging APIs, not those UI paths.
- Independently compare original source PNG pixels with embedded PNGs (including packed metallic/roughness channels). GLB-to-GLB hashes alone do not prove source fidelity.
- Record hardware GPU, decoded texture memory, load timing and memory release on target devices separately. No performance threshold is asserted by this harness.
- Keep the 16 converted characters static until rigging is independently certified. Do not attach semantic animations to unknown clips.
- Report all 75 unique IDs and reconcile failures or missing stages before calling the lot certified.

No production renderer, models, textures, source files, generated bundles, store or gameplay changes are part of this lot.
