# FP.06 — Placement Ghost Preview: certification

Part of the Future Position & Ghost Preview System (`docs/ghost-preview.md`). Dependencies: FP.01 to FP.05 are in `main` (PR #734).

## Evidence (`docs/validation/fp06-placement/`)

- `fp06-placement.png`: summary of the nine captures.
- `perspective-*.png`: 3D, perspective camera.
- `isometric-*.png`: 3D, orthographic isometric camera (turned 45°, tilted 35.26°).
- `iso-*.png`: isometric 2D.
- In each series, red over an obstacle, green on free ground, then built.
- `report.json`: the report of `scripts/test-placement-preview-browser.mjs` (PASS).
- `Builder.cs`: the game script of the 3D test. It is project content: the engine only provides the tools.

The tests run in **exported games**, in Chromium, with the **real mouse and keyboard**. Each one checks:
- red over an obstacle, where a click builds nothing;
- green on free ground; in 3D, the R key turns the building;
- a click builds the copy exactly where the ghost stood;
- the new building then blocks its own place;
- a right click leaves the building mode (3D).

The 3D tests are driven by a C# game script; the isometric 2D test is driven by WarNode only.

## Parity

| | C# / WarScript (Unity axes) | Isolated JavaScript | WarNode | Web export |
|---|---|---|---|---|
| Preview | `Placement.Preview` | `ctx.Placement.Preview` | *Placement · aperçu sous la souris* | browser test |
| Confirm (checked again) | `Placement.Confirm` | `ctx.Placement.Confirm` | *Placement · confirmer* | browser test |
| Cancel | `Placement.Cancel` | `ctx.Placement.Cancel` | *Placement · annuler* | browser test |
| Tests | `tests/fp06-placement-preview.test.mjs` | same file (real Worker code) | same file | `scripts/test-placement-preview-browser.mjs` |

## Engine rules (WL-ENGINE-001)

Nothing in the engine belongs to a game. The validity rule is the editor brush's (`placementBlockedBy`). The game decides:
- the object to place;
- the inputs;
- the costs and any extra refusal (`allowed = false`);
- the placement surface and height.

### Height in 3D: the developer's choice

The object's base stands on the point the script gives. A C# or JavaScript script sets that point itself: on the ground, as in `Builder.cs`, or on whatever is under the mouse. WarNode's « Hauteur » field leaves the same choice. Empty, the object stands on whatever is under the mouse (stacking); with a number, it stands at that height (the ground).

## Known limit and planned follow-up

**Isometric 2D footprint — done in FP.07** (`docs/ghost-preview.md`, Placement Footprint). Before FP.07, the footprint drawn and tested was the sprite's rectangle (in isometric 2D, the overlap test uses the diamond under the foot). This is not a final limit. A follow-up lot will add a **customizable footprint, independent of the visual size**: rectangle, diamond, circle or polygon. It will be shared by the overlap test, the outline drawn on the ground and the editor brush.

## Also fixed

**Exact arrival of NavMeshAgents.** An agent now stops on its destination, the last corner of its path, when the step is clear. It used to stop up to half a frame of travel away (23 cm measured at a low frame rate). Units now stand on their ghost (0 cm) in 3D (perspective and isometric cameras) and in 2D. The Destination Ghost Preview test now also runs with the isometric 3D camera.

## Compatibility

- **UI.DOCK.01 (#735):** FP.06 merged with #735 has no conflict. The only shared file is `runtime-files.json`, a generated line-by-line list where each side adds its own line. The separate Game view test and the FP.06 and destination tests also run on that merged tree. #735's files are not modified.
- **WL-CI-001:** the player bundle is not committed. `runtime-files.json` and `js/core/player-modules.js` were regenerated with `npm run build:runtime`.
