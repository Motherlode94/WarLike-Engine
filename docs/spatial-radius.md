# AI.05 — Generic spatial radius and nearest queries

Extend existing spatial index with exact axis-aligned bounds-distance filtering, nearest ordering, optional altitude, limit and predicate. Coordinates and distances are scene pixels, elevation converted at 64px/m. Index is a snapshot and must be rebuilt after geometry changes. No behavior or gameplay. Scripting/visual nodes and editor diagnostics pending.
