# VFX.04 — Particle collision response

Optional Bounce and Slide, restitution, tangential friction, normalized lifetime loss, swept radius and optional 3D zero-height plane. Nearest AABB contact wins, with up to three contacts per frame. Legacy Collision enabled without new options retains the previous kill behavior. No gameplay damage or rigid-body impulses. Colliders are the existing simplified solid bounds, not exact meshes or native physics shapes. Heightfield terrain is excluded from advanced AABB response (not mistaken for a solid box); sampled terrain contacts, collision masks, trigger callbacks and exact shape contacts remain future work. Legacy zero-height clamp otherwise retained.

Stacked on VFX.03. Pure sweep/response assertions executed in isolation, FX runtime JavaScript parsed, repository tests added but not executed here. Browser, full CI, performance, saved projects and Web export pending.
