# AN.31 — Crowd animation baseline

Run `node scripts/benchmark-crowd-animation.mjs` from the repository root.
The benchmark samples the real Quaternius GLB walking animation at independently
offset phases for 50, 100, 256 and 500 instances. Each size uses three warm-up
frames and twenty measured CPU frames. JSON reports median, p95 and maximum
sampling time, node count and a finite-value checksum.

This is a CPU pose-sampling baseline, not a game FPS certification. No timing
threshold is enforced across heterogeneous machines. Skin deformation, drawing,
Animator graphs, IK, navigation and browser memory are excluded; a browser
benchmark with the actual project is still required. No results are claimed
until the benchmark is executed on a specified machine.
