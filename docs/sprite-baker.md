# SB.01 — Sprite Baker capture API (draft)

For Claude 2D: serve the Engine checkout, open its editor page in Chromium and import the production-only module. It is not a new game/runtime component and does not change the existing viewport.

```js
const {createSpriteBaker,spriteFramePng}=await import('/scripts/sprite-baker/capture.mjs');
const response=await fetch('/assets/path-to-master.glb'); // substitute the real catalogue path
if(!response.ok)throw Error('GLB unavailable');
const baker=createSpriteBaker(await response.arrayBuffer());
try {
 const frame=baker.capture({
  width:1024,height:768,pixelsPerMeter:64,
  yaw:45,pitch:35.26438968,pivot:[0,0,0],anchor:[512,500],
  clip:null,time:0,materialColors:{},supersample:2
 });
 const png=await spriteFramePng(frame);
 // frame.rgba: Uint8ClampedArray, top-left row order, straight alpha.
} finally {baker.dispose()}
```

- Reuses Engine program3d, GLB parser, pose evaluator and per-material color override. Fixed studio light profile war.sprite-capture.v1; no scene, grid, fog, postprocessing or effects. Uses actual base color, metallic, roughness and emission. This is not a promise of pixel parity with an arbitrary authored scene or IBL.
- One transparent render pass per frame, direct RGBA readback; 2x optional supersampling with alpha-correct averaging. No black/white dual background.
- Exact metres from parser normalization; fixed pivot and pixel anchor across frames. Yaw 0 looks from +Z, pitch 0 is level, pitch 90 is top down. Pitch 35.26438968 with yaw 45 is isometric. Adapt yaw to the existing GLB forward convention. 64 px/m master, 32 px/m optional. Explicit size; clips outside bounds reject instead of cropping.
- Clip names exact, no invented fallback; time in seconds, loop opt-in. Rig pose and part motion sampled from source. Palette keys are exact glTF material names with sRGB hex values.
- First lot supports texture-free PBR Originals, opaque and constant-alpha mask, and part-sorted alpha blend (not exact for intersecting transparent surfaces). Textured assets and unsupported material warnings reject rather than silently degrade. No masks, atlas builder, batch UI, effect layers, or runtime export yet.
- Only a separate WebGL context is used. Dispose it after a batch; reuse baker for all views and frames of one GLB. No saves, project state, renderer modifications, or generated bundle edits.

## Validation

`node --test tests/sprite-baker-math.test.mjs`
`node scripts/test-sprite-baker-browser.mjs` (requires installed Playwright Chromium).

The browser test is included in the existing Engine integrity workflow (pbr-3d job). It uses a synthetic untextured animated GLB and checks transparent and half-alpha pixels, straight-alpha RGB, 32/64 px per metre, material recoloration, PNG encoding, exact sampled translation, loop restart, clipping refusal and unknown clip refusal. Actual MIL.02 pilot, real rig and glass, all orientations, visual PBR comparison and Chromium execution remain to certify. Do not start full sprite generation until pilot approval.
