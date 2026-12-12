# RENDER.2D.02 — RGB material masks

Generic per-instance 2D color slots for imported PNG sprites/atlases. In Sprite Renderer choose the matching .materials.png and .sprites.json together; the manifest's warlikeOriginals.materials encoding rgb-slot-weights declares up to three named slots. Source and mask must have identical dimensions. Choose each color independently, reset overrides or detach mask. The source and alpha are preserved; luminance of the original pixel relative to the default slot color preserves shading. Global tint applies after the selective mask. Without overrides, legacy rendering is unchanged. Mask and overrides are serializable component data. Existing bounded tinted-image cache is reused. No game/faction logic.

Scope: imported PNG spriteDataUrl only. Store/Library automatic mask transfer, dedicated WarScript/Blueprint/WarNode bindings, browser and exported player certification remain separate work. Maximum mask file 4 MiB and source 8 Mi pixels. Pixel-level unit tests added; CI not yet verified.


## Opt-in fourth slot (FIX.BAKER.02)

For categorical WarLike masks in which white represents a fourth material,
declare `encoding: "rgb-white-slot-weights"` and a slot with
`channel: "white"`, e.g. id Insignia. The shared minimum of RGB is the
white weight; subtract it from each primary channel. No white override means
white regions remain unchanged rather than receiving paint overrides.
Legacy `rgb-slot-weights` retains its existing three-channel behavior.
The caller/importer must explicitly construct this new encoding; it is not
automatically inferred from any existing mask. Store import, Inspector
assignment and actual pilot/export remain to be verified.


## FIX.BAKER.03 — Visible-region tint cache

Sprite-sheet drawing now resolves the selected cell before recolouring and
caches the source region with a one-pixel filtering gutter. The shared LRU
retains its 8,388,608-pixel and 64-entry limits. The public full-image tint API
is unchanged; oversized individual regions still fall back to the original
source. A browser regression checks 16 distinct tints across two cells of a
2048 × 2048 sheet, requiring no further readbacks on a second pass.
This is a cache regression, not a measured FPS guarantee. Real masked
helicopter animations, 1/5/6/9/16 palettes, memory, mask image eviction and
offline export must be tested separately. The branch depends on FIX.BAKER.02.

## FIX.BAKER.07 — Animated palette working set

Replace linear region lookup with an identity-indexed Map LRU. The regional cache is bounded by 512 entries and 32 Mi pixels (128 MiB nominal RGBA canvas storage, not total browser memory); a single allocation remains limited to 8 Mi pixels. Eviction still occurs above either bound. Already validated mask URLs skip repeated base64 validation on cache hits. Pixel recolouring and alpha equations are unchanged. Browser regression uses actual material masks and 16 palettes × 16 frames of 256 × 256 cells; the second complete cycle must perform zero readbacks. This tests cache reuse, not FPS, cold-start stalls, total memory or actual pilot fit. The rebuilt exported player and independent pilot measurements are mandatory before certification. No generated bundle committed.
