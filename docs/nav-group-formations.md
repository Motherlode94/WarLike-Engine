# NAV.09 — Formation routing foundation

Use `formationSlots(count, center, forward, shape, spacing)` to generate grid, line, column or wedge destinations in scene pixels (64 px = 1 m). Use `setGroupDestination(entities, members, center, mode, {shape, spacing})` to issue distinct destinations to active NavMeshAgents. The approach vector is the group centroid towards the destination. Spacing is raised to the largest agent diameter plus clearance. Each agent keeps its own terrain and water profile. At most 128 agents and eight slot attempts per agent are processed per order. Failed assignments retain their previous state.

This is a runtime API foundation. It does not yet expose a WarScript/Blueprint command, select units with the camera, maintain formation cohesion during travel, coordinate arrivals or implement reciprocal crowd avoidance. Those belong to RTS.01/RTS.02 and subsequent group navigation work.

## FP.01 — Formation Preview

`planGroupDestination(entities, members, center, mode, {shape, spacing, forward})` returns what `setGroupDestination` would do, without doing it: the slots, and for each member whether it is accepted, its destination, its start, its path and the path length. No agent state is written. `setGroupDestination` applies this same plan, so a preview always matches the order that follows it. `forward` sets the formation's facing (for example from a drag); without it, the facing goes from the group's centroid towards the centre.
