# EXC.01 — Terrain cut foundation

Editor-side generic cut along a sampled curve, using existing Gaia v1 normalized samples and reversible road grading patch application. No source mutation during preview. Explicit refusal for insufficient grid detail, lower bound and tile boundary, bounded work. Tests cover determinism, exact reverse, stale plans and no changes outside influence. One tile only; surface deformation, not vertical walls or cavities. No Inspector, gizmos, runtime APIs, material changes or real browser certification yet. CI pending.

## EXC.02 — Profile authoring foundation

Extends the existing preview API without introducing new scene data or a second terrain. Optional settings: `pathMode` (smooth default or linear), `wallProfile` (smooth default or linear), `startRamp` and `endRamp` (metres along path, default zero). Preview still returns the v1 reversible patch. The linear mode preserves authored corners; overlapping influence uses a maximum rather than additive excavation. Ramp lengths cannot exceed total path length. Heightfield walls are slopes, not vertical faces; small cuts require adequate terrain resolution. Single tile only, no runtime deformation, no new renderer or navigation backend. Existing Gaia collision sampling is not certification of agent traversal. Godot bridge projection and editor authoring are follow-up work; no change of backend.

Acceptance: angular paths, non-additive intersections, ramp elevations, wall profile differentiation, reversibility, invalid settings and old defaults. Tests added, execution not yet certified.
