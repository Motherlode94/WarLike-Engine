# PERF.RTS.06 — Certification protocol

Status: benchmarks integrated; RTS measurements pending. The historical Web backend remains the target of these measurements; no Godot migration claim.

Run the opt-in **PERF.RTS certification** workflow after integration into main and explicit owner approval for heavy CI (WL-PR-006). Five independent jobs retain available JSON reports even if a benchmark fails. Run the same revision locally using the five npm commands below.

| Command suffix (npm run bench:perf-rts:) | Report |
|---|---|
| navigation | navigation.json |
| animation | animation.json |
| vehicles | vehicles.json |
| environment | environment.json |
| combined | combined.json |

Reports are under .validation-tools/perf-rts/. Preserve commit SHA, hardware, software versions, resolution and render settings alongside reports. Use identical hardware and fixtures for before/after comparisons.

## Gates

- Functional: all cases complete; no invalid coordinates, runtime exceptions or lost agents; preserve the individual benchmark assertions. An incomplete report is not a pass.
- Performance: compare P50/P95/max and stage times. 16.67 ms per frame is the 60 FPS reference, 33.33 ms for 30 FPS. A passing functional check does not imply either budget is met.
- Software Chromium: diagnostic baseline only, not hardware GPU or mobile certification. Record actual visibility, submitted geometry, and sampled GPU timings where supported.
- Hardware acceptance: real GPU, fixed 1920x1080, editor Play and exported game, sustained frame pacing and memory, representative authored scene. Separate mobile test on actual devices.
- Optimization: use measured hotspots; rerun identical workloads after each change. Respect historical-backend maintenance scope and Godot delegation.

## Known baseline

PERF.BASE PR #839, workflow 49613546961: physics P95 at 20/50/100/250/500/1000 dynamic bodies: 0.80/1.18/3.51/19.77/76.31/292.89 ms. No invalid samples or editor/export trajectory divergence in the WASM fixture. This is not a navigation or game FPS measurement.

## Release gate

No RTS performance certification, release claim, or ROBUST progression until actual reports are inspected, failures corrected and remaining limitations explicitly recorded. No production gameplay is added by the benchmarks.
