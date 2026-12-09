# LIB.P05d — Native animated atlas browser acceptance

Run: npm run build:runtime, then node scripts/test-library-animated-atlas-browser.mjs (Chromium installed).

The test builds a deterministic four-cell PNG in Chromium and wraps it in a Library v1 package with a SHA-256, two native clips and a repeated frame. It imports the package through library-import.html, checks the installed prefab and idempotent reinstall, instantiates it using the editor's prefab API, checks Inspector/SpriteFrames, moves it in Scene, samples rendered pixels during Play, checks Stop and persistence after reload, and samples the actual standalone exported player. Screenshots and report are CI artifacts.

Scope: this verifies Engine manual package ingress, not the live Store-to-Library popup or Library's atlas generation. Pivot and pixelsPerMeter are retained as metadata only. Mask/socket transport is not certified by this test. Certification is pending until CI passes.
