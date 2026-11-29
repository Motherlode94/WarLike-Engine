# External Engine Components — licenses and use

WarLike integrates third-party engines as **dependencies**, without copying their source indiscriminately.

## Rapier 3D Physics
- Upstream: https://github.com/dimforge/rapier
- License: Apache License 2.0
- Dependency: `@dimforge/rapier3d-compat@0.21.0`
- Adapter: `js/core/rapier-physics-3d.js`
- Supported adapter functions: `loadRapier3d`, `createRapierScene`, `stepRapierScene`, `disposeRapierScene`

To use the adapter, the npm package must be installed and your application must be bundled or have an import map resolving the bare specifier. **The current static Cloudflare editor does not bundle npm imports by default.** The adapter is therefore opt-in and is not yet enabled in the browser Play Mode. Falling back to the internal physics is intentional.

Apache-2.0 obligations: preserve applicable copyright and license notices if redistributing library binaries and include a copy of the Apache 2.0 license and relevant NOTICE file, if any. The upstream library is not authored by WarLike.

## three.js (3D) and Phaser (2D) — shipped with the Engine
- three.js: https://github.com/mrdoob/three.js — MIT — `three@0.186.1`, vendored in `vendor/three/` (core module, `OrbitControls`, `GLTFLoader`, `BufferGeometryUtils`, `SkeletonUtils`).
- Phaser: https://github.com/phaserjs/phaser — MIT — `phaser@4.2.1`, vendored in `vendor/phaser/` (`phaser.min.js` classic script, `phaser.esm.min.js` ES module).
- Since 29 Nov 2026 no Engine page loads them from a CDN: `v2-three.html`, `v2-phaser.html`, `examples/iron-defiance` and `examples/operation-relay-3d` resolve them from `vendor/` (Rapier in `v2-three.html` too). The pages work offline and on a self-hosted copy.
- `npm run vendor:engines` copies the builds from `node_modules`; `npm run check:vendor` and `tests/vendored-web-engines.test.mjs` fail when `vendor/` is missing or differs from the pinned versions.
- Scope, stated plainly: the main editor and its Play / Web export keep WarLike's own WebGL 3D renderer and Canvas 2D renderer. three.js and Phaser power the `v2-*` pages and the examples; they are not a second renderer for existing projects.
- Still loaded from a CDN: Monaco in the Script Studio (`script-editor/app.js`) and `<model-viewer>` in the asset store preview.

## Jolt Physics (future native candidate)
- Upstream: https://github.com/jrouwe/JoltPhysics
- License: MIT
- Language: C++17
- Status: researched, **not copied or linked**.
- Do not claim that Jolt runs in WarLike until its build and runtime integration are tested.

## Acceptance criteria
1. Install dependencies and bundle for static hosting.
2. Integration test: create static ground + dynamic body; verify falling, collision, and restitution.
3. Verify memory disposal on scene reload and Play stop.
4. Compare simulation physics against fallback in browser.
5. Record timings across 10, 100, 1,000 moving rigidbodies.

Models, textures, scripts and game characters from third-party catalogs require separate per-asset license verification.
