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

## BAKER.01 — Tiled capture (pending browser certification)

Opt in with `baker.captureTiled({...options, tileSize: 2048})`. The legacy
`capture()` limit remains unchanged; the returned frame schema and PNG helper
are unchanged. Full dimensions are limited to 8192 × 8192 logical pixels (up
to 256 MiB of assembled RGBA); each physical render buffer is limited to 2048
pixels per side, reduced further for 2x supersampling or smaller GPU limits.
The full supersampled viewport must fit MAX_VIEWPORT_DIMS; unsupported hardware
fails explicitly rather than silently reducing resolution.

Tiles use the identical full-frame camera, pose, shader uniforms and depth
range, with an offset WebGL viewport. Each tile is converted to top-left
straight-alpha RGBA and copied into the full frame. Clipping is checked against
the whole image, not against each tile. This preserves the global anchor and
material lighting across tile boundaries. The production-only module is
modified; no shared renderer or runtime bundle change.

The tests cover odd dimensions, tile boundaries, supersampling, invalid
dimensions, animation, palette overrides, translucent material and a frame
wider than 2048. Browser execution and real master comparison are required
before certification. Store planning, large atlas representation, textured
materials and regeneration of the 38 affected assets are separate work;
this change does not claim that oversized sprites are already usable in Engine.

## BAKER.02 — Textured PBR capture (pending certification)

Use `const baker = await createTexturedSpriteBaker(glbArrayBuffer)` from the
same capture module, then use `capture` or `captureTiled` as before.
The existing synchronous factory remains available for untextured assets.
The async factory waits for all decoded images and uploads before returning;
it rejects unsupported materials, missing images, oversized GPU textures
and normal maps without derivative support rather than capturing placeholders.

Base colour, metallic/roughness, normal, occlusion and emissive maps use
the Engine GLB parser's per-map UVs (including supported texture transforms)
and its existing PBR shader, with the same linear filtering and WebGL1
non-power-of-two clamping. OPAQUE ignores sampled alpha; MASK uses the
cutoff and a stencil coverage pass to make surviving samples opaque;
BLEND retains the existing sorted straight-alpha capture. Supersampling
still averages coverage. The async capture reports profile
`war.sprite-capture.pbr.v2` and the same frame structure.

This is a production-only API; the shared renderer and runtime are unchanged.
Synthetic browser tests cover base texture, opaque alpha, mask coverage and
tiled parity. Tests of each secondary map, mixed materials, actual Meshy
GLBs, animated rigs and visual comparisons remain required before certification.
The Store caller and texture-aware palette mask generation remain separate;
a tint multiplied by a source texture is not a categorical RGB mask.
