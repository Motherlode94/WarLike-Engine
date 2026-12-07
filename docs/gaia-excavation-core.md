# EXC.01 — Terrain cut foundation

Editor-side generic cut along a sampled curve, using existing Gaia v1 normalized samples and reversible road grading patch application. No source mutation during preview. Explicit refusal for insufficient grid detail, lower bound and tile boundary, bounded work. Tests cover determinism, exact reverse, stale plans and no changes outside influence. One tile only; surface deformation, not vertical walls or cavities. No Inspector, gizmos, runtime APIs, material changes or real browser certification yet. CI pending.
