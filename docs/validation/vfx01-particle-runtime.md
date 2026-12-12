# VFX.01 — Particle runtime timing and lifecycle

Fixes emission across short cycles, partial Start Delay and non-looping duration frames; rates are integrated only over active time. Bursts at a cycle boundary belong to the next cycle (time 0); entries at or beyond Duration are ignored. Both quality and per-system caps remain. Runtime reset now clears emitter clocks and queued Play/Stop/Emit commands, including when the same object instance is reused. No assets, renderer, or generated bundle are edited.

The existing timing assertions are updated to count elapsed active time, not an extra frame at the delay boundary. New regression tests cover multiple cycles, variable steps, partial frames, and reset. Pure module assertions executed in isolation; full repository tests, runtime integration tests and browser/export remain pending.
