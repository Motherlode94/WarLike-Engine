# PERF.RTS.06 — Certification protocol

Status: initial RTS certification failed; FIX.01–05 integrated; post-fix measurements pending. The historical Web backend remains the target of these measurements; no Godot migration claim.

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

## RTS baseline — run 49765487320

[Original workflow](https://github.com/Motherlode94/WarLike-Engine/actions/runs/49765487320), commit `b9e60221e6f603b279307273102b011e0c570df0`. Preserve the original artifacts. 23/28 functional cases passed, but the workflow failed.

| Units | Navigation P95 (ms) | Vehicles P95 (ms) | Combined FPS (software GPU) |
|---:|---:|---:|---:|
| 20 | 0.565 | 0.420 | 3.197 |
| 50 | 1.057 | 0.722 | 1.765 |
| 100 | 2.978 | 2.554 | 0.929 |
| 250 | 14.245 | 15.751 | 0.371 |
| 500 | 55.545 | 64.563 | 0.183 |
| 1000 | 221.454 | 250.321 | unavailable |

Animation timed out at 500 and 1000. Combined rejected one order each at 250 and 500, and timed out at 1000. Navigation accepted all orders but arrival is not a pass gate in the existing fixture. Environment passed CPU generation at 1/4/16/64 km², not render or streaming acceptance.

## FIX.06 recertification

FIX.01 (#847) spatial queries; FIX.02 (#848) planning-local scatter snapshot; FIX.03 (#849) GLB CPU overhead; FIX.04 (#850) rejected-order diagnostics; FIX.05 (#851) partial profiles. Diagnostics do not themselves resolve refused orders or software GPU timeouts.

Launch a NEW manual workflow against main, not a rerun of run 49765487320 (which uses the old commit). Compare identical tiers, renderer and fixture settings. Keep partial samples separate from complete 30-frame measurements. Compute CPU reduction as (baseline - new)/baseline * 100; FPS gain as (new/baseline - 1)*100. No imputed values for missing data. Compare runner hardware and note any differences. Retain all failed cases and rejected-order evidence. Do not equate 66 passing ordinary CI workflows with RTS certification. Real GPU, editor and mobile gates remain outstanding.
