# FIX.3D.02 — Ground contact and precise visual bounds

Evidence: PR #773, docs/validation/meshy-cert01/placement/README.md. The reported floating characters are actually embedded 0.25 m below the starter slab when instantiated without surface placement. The source GLB pivot is not the cause. The surface-placement path already aligns the tested 36 characters. Separately, objectBounds3d's minimum extents enlarge 11 thin models.

## A — Editor insertion

Use a generic editor insertion policy shared by workspace add, asset Inspector add, visual packs and hierarchy asset drops. Resolve a valid support surface at the intended X/Z using existing geometry and placement infrastructure; respect authored explicit elevation, parent-local placement, existing scenes and absence of a valid surface. No fixed 0.25 m offset, no automatic relocation of old entities, no gameplay or category-specific logic. Do not change prefab3d's low-level origin contract for scripts or runtime spawns.

Test real UI actions on a default slab and an elevated/negative-height surface, absence of support, and intentional elevated placement. Verify undo/redo, save/reopen, Play/Stop and offline export. Preserve object IDs, dimensions, materials, transforms outside the newly inserted object's placement, and hierarchy semantics.

## B — Exact visual bounds

Separate actual GLB dimensions from enlarged interaction/helper bounds. The mesh renderer, picking triangles, smart surface contact, culling, shadows, gizmo scaling, hierarchy/affine transforms and bone/socket positioning must use compatible transforms. Preserve physics-specific safety minima and larger hit targets only where genuinely needed, without using them to stretch visual geometry. Preserve legacy primitive behavior and explicitly authored nonuniform scaling. No mass rewrite of saved scenes. Audit legacy aliases and imported GLBs as well as native catalogue GLBs.

Acceptance: positive finite extents including 4 px/64 m and flat source axes; all 11 reported models plus generic thin/flat fixtures; rotated and parented instances; 3D rendering/picking/contact parity; collider overrides; no regression for normal-size objects. Verify against original scene and exported player. Treat intentional offsets and animation root motion separately. Do not regenerate or modify assets to hide the issue.

## Gate

Owner authorized this production change and PR under WL-PR-006. No new PR without explicit authorization. Existing #773 owns evidence and harness corrections; do not duplicate or edit its branch. Test on current main before claiming certification. Implementation: exact GLB bounds; shared vertical support ray for default upright catalogue insertion; preserve explicit elevation and parent drops; bone socket per-axis scale. Native authored prefabs are left unchanged by default insertion. Primitive support retains existing oriented-box approximation; unloaded GLB supports are not fabricated. Full browser, UI and hardware acceptance remain pending.

## CI follow-up
Three native-flat-glb tests failed because the mesh collider retained old visual minimum extents and its vertical offset. Share authored dimension conversion with visual bounds; remove obsolete offset while retaining body depth fallback correction. 48 isolated numerical assertions passed on exact source, not a Rapier or browser run. Existing failing tests unchanged. Export worker timeout remains unverified. Rebased onto current main without modifying generated runtime bundle.
