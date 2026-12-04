# RB.02 — WarComponent dependency planning

`resolveWarComponentDependencies(catalog, roots)` validates existing portable WarComponent definitions and returns an exact-version, dependency-first plan. Missing modules, incompatible versions, duplicates and cycles fail before installation. It never evaluates payloads or changes execution trust. This is a dependency planner, not a JS import bundler, ModuleScript runtime or package installation UI.
