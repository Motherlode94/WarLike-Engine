# Beyond Defilade — Generic Engine capability backlog

2026-12-14. Product reference: https://store.steampowered.com/app/5246700/Defilade/ (announced features, not independently benchmarked). Goal: enable Iron Defiance authoring, not embed game rules in Engine. WL-GODOT-001, WL-ENGINE-001, WL-SCOPE-001, WL-COMPAT-001 apply. No new game genre, no default player, no automatic backend migration.

## Evidence and gaps
Existing source/docs observed on main: gaia-terrain-cut.js / gaia-excavation-core.md (single-tile reversible heightfield cut); nav-mesh-agent.js / navigation-queries.md (path queries, ground sampling); perception-queries.md (AABB LOS and cone, not mesh certified); behavior-tree.md (sequence/selector/inverter/action/condition, no Blackboard); entity-interaction-query.md (pairwise geometry); animator modules and animation docs. Presence is not certification. EXC.02–03 PR #827 pending. Other capabilities below are candidates requiring code audit before implementation, not claims of absence.

| Lot | Priority | Generic authoring/runtime capability | Acceptance evidence |
|---|---|---|---|
| EXC.04–10 | P0 | Existing excavation roadmap: editor trace, geometry, access, persistence | Undo, reopen, collision and export parity |
| NAV.3D | P0 | Multi-level paths, links, footprint clearance and revision invalidation | Stacked floors, narrow passages, no teleport |
| COVER | P0 | Generic geometry/occlusion queries for authored virtual scenes | Reproducible scene geometry, backend parity |
| LOC | P0 | Data-driven posture, traversal links, motion constraints | Continuous transitions, no mesh penetration |
| IK | P0 | Foot/hand targets and joint constraints | Slopes, steps, authored attachment targets |
| SYNC | P0 | Multi-entity animation synchronization and cancellation | Stable phase and cleanup |
| AI.BT | P0 | Blackboard, tree serialization, WarScript/WarNode bindings and debugger | Isolated instances and deterministic ticks |
| AI.SENSOR | P0 | Generic visual/audio events and query budgets | Occlusion, layer filtering, bounded updates |
| AI.GROUP | P0 | Generic reservation and agent coordination primitives | No duplicate reservation; cancellation |
| INTERACT | P0 | Interaction anchors, state, range and lifecycle | Script events, cancellation, save/reopen |
| ATTACH | P0 | Generic entity attachment and paired carrying animation | Detach/undo, stable transforms |
| VEH.PHYS | P0 | Vehicle locomotion constraints, orientation continuity and physics ownership | No oscillation, sideways teleport or chassis flips |
| DAMAGE | P0 | Generic component state events and replaceable geometry | Deterministic state transitions |
| BUILD | P1 | Modular placement, snap, preview and validation | Undo and project portability |
| OCC | P1 | Generic occupancy slots, seats and anchors | Reservation, release and persistence |
| INV | P1 | Generic containers and transactional transfer APIs | No duplication, save/load |
| WORLD | P1 | Versioned world-state persistence | Migration, rollback, exact reopen |
| WEATHER | P1 | Environmental effects and surface parameters | Stable visual/physics data contracts |
| AUDIO | P1 | Spatial audio and occlusion | Layer filtering and browser parity |
| PERF | P0 | Profiling, LOD, batching and bounded query budgets | Measured frame-time on reference hardware |
| CERT | P0 | Scene/Game/Play/Stop/export regression gates | Browser evidence; old projects unchanged |

## Project boundary
Iron Defiance scripts own all game rules: rescue and medical animations, morale, logistics, territory, vehicle recovery, squads, objectives, inventory economy, construction costs, campaign and UI. These are virtual game features, not Engine modules. User authors the game; no prefab game or demo added to Engine.

## Sequencing
Stability and open PRs first; certify EXC.02–03, then EXC.04 and audit NAV.3D / LOC / VEH.PHYS. Before coding each lot, inspect existing implementation and Godot bridge ownership; extend rather than duplicate. No performance superiority claims without matched benchmark. Browser/export certification pending. Five PR maximum; explicit publication authorization required.

## Environmental detail and compact HUD — reference screenshot review

Visual targets inferred from the supplied Defilade screenshot, not a verified list of its internal implementation. Extend existing systems after audit; do not introduce a second renderer or duplicate UI state.

| Lot | Priority | Scope | Acceptance |
|---|---|---|---|
| DECAL.01 | P0 | Generic surface-projected marks, layer masks, lifespan and bounded batches | Correct projection on uneven terrain, no z-fighting, save/export policy explicit |
| TRACK.01 | P0 | Generic motion-driven surface marks and optional footprints | Continuous traces through turns, bounded memory, reset on Stop, independent of movement authority |
| GAIA.FIELD.01 | P1 | Authored agricultural surface patterns, furrows and material variation | Repeatable seed, terrain alignment, no collision changes by default |
| GAIA.SNOW.01 | P1 | Surface coverage, snow material parameters and optional accumulation | Terrain and vegetation visual consistency, reversible settings, no implicit physics mutation |
| VEG.01 | P1 | Generic vegetation instances and script-driven state replacement | LOD, collision state consistency, persistence and no duplicate instances |
| VFX.SMOKE.01 | P0 | Audit existing particle-system.js; improve smoke rendering and budget | Measured performance, depth sorting, browser fallback; volumetric rendering only when supported |
| SHADOW.01 | P0 | Audit shadow-map-3d.js; improve stable shadow quality | Camera motion stability, quality tiers and measured cost |
| UI.WORLD.01 | P0 | Generic world-space UI anchors projected to viewport | Occlusion option, clipping, resolution scaling, independent of HUD layout |
| MAP.01 | P0 | Scene-derived minimap, terrain snapshot, live entity markers and camera footprint | World/minimap round-trip, terrain revision refresh, resize and export parity |
| UI.TABS.01 | P1 | Generic compact/retractable panels and tab state | Existing HUD commands preserved, no input leakage, keyboard access |

### Implementation order
Resolve EXC.02–03 integration and overlapping PRs first. Audit MAP.01 / UI.WORLD.01 and DECAL.01 for reusable foundations. TRACK.01 consumes DECAL.01 only after its contract is established. Weather and vegetation use the same scene document and backend ownership. Iron Defiance owns marker semantics and HUD arrangement; Engine exposes generic tools. No real-time functionality is claimed by this documentation change.
