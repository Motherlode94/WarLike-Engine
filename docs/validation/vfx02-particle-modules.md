# VFX.02 — Particle evolution, local simulation and procedural renderer

Stacked on VFX.01 (#775), not ready for a separate PR until its base is merged. Existing authored settings remain readable; optional fields are displayed by the data-driven Inspector without rewriting old scenes.

- Local particles: translation and full rotation of existing particles, velocities and trail history; newly spawned particles are not moved twice. World particles remain independent. 3D emission follows Y*X*Z renderer rotation. Existing zero-height floor clamp remains.
- Curves: Inspector text keys `0:1;0.5:2;1:0` for size and alpha, `0:#ff0000;1:#0000ff` for gradients. Times normalized, values bounded, duplicates last wins.
- Motion: procedural sinusoidal turbulence acceleration, frequency, optional velocity limit, angular velocity and trail history. Not full Unity Noise/Velocity over Lifetime parity.
- Renderer: procedural glow, soft, disc, square; additive and alpha; square rotates; alpha batch sorts by camera depth; two draw calls maximum retained. No texture/flipbook assets yet.
- Validation: 12 assertions on exact code in isolation, including FX runtime with physics and external force calls stubbed. Renderer JavaScript parsed, GLSL not compiled. Added four repository regression tests; full CI, browser, visual/export, legacy scene and hardware checks pending. No new runtime module or generated bundle.
