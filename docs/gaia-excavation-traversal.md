# EXC.03 — Excavation traversal contract

Depends on EXC.02. Tests exercise the actual existing collision floor sampler and navigation slope predicate after applying and undoing a cut. No new simulation or renderer. A wide footprint can sample the bank; centreline traversability does not certify full agent clearance. Real agent pathfinding, dynamic collider rebuild, editor interaction, Godot projection and browser/export remain pending. Run `node --test tests/gaia-terrain-cut.test.mjs tests/gaia-excavation-traversal.test.mjs` before integration. No test execution claimed.
