# RENDER.3D.03 — Palette and textured color parity

Complement to #635 (per-material Inspector and state) and #639 (PBR maps, alpha and controlled exported RGB). Uses a real bundled Fluvia soldier with winter/desert palettes, plus two imported unlit sphere GLBs with/without a known base-color texture. No runtime or asset changes.

Real Inspector palette selection, single-channel override, reset, instance isolation, and textured color overrides. Shared geometry fingerprint (base image/UV SHA-256, material colors and alpha) before and after editing. Fixed orthographic Play camera; material response checks on actual WebGL captures. Reopen, actual UI Web ZIP download, extracted player with all external requests blocked. Static sphere interior RGB tolerance 6/255 between editor Play/reopen/export; soldier palette grid must show a visible difference at every stage (not exact animated silhouette parity). Reports and screenshots are CI artifacts.

Scope: representative palette and constant-texel texture controls, Classic graphics, no shadow/post-processing. Not full-frame exact pixel parity, patterned UV orientation, animated pose parity or all GPU profiles. CI not yet executed at submission. Run npm run build:runtime then node scripts/test-material-palettes-3d-browser.mjs.
