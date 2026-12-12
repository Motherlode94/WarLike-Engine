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
