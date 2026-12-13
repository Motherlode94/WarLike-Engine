# VFX.CERT — Browser acceptance gate

Branch stacked on VFX.08. The harness compiles the actual FX shader, decodes a generated two-frame red/green PNG, renders both frames with the real Canvas and WebGL particle renderers and asserts center pixels, GL error and draw call count. It then builds and launches standalone 2D and 3D exports with the embedded atlas, blocks external requests through the shared helper, checks authored data and live particles, and repeats the renderer probes using the exported bundle. Screenshots and JSON report under .validation-tools/vfx-cert.

Run: npm run build:runtime && node scripts/test-vfx-cert-browser.mjs

This is a test implementation, not a PASS report. Not executed here; no browser, repository checkout or hardware measurements available in this connector session. The source probe runs modules directly, not the actual Inspector or Editor Play UI. Separate acceptance remains for true Inspector file import, preset apply/undo, save/reopen, real Play/Stop, animation of all frames on game canvas, older projects, collision/forces/sub-emitter behavior, multi-scene unloading and GPU budgets. CI and actual visual review are mandatory before certifying 80%. No workflow edits or generated bundle commits.
