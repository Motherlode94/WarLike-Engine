# Future Position & Ghost Preview System

A generic system (WL-ENGINE-001) to show, before anything is committed, where objects will be and what they will look like there. It shows; it never gives an order. Games use it under several names, all built from the same pieces:

| Use in games | What it is here |
|---|---|
| Formation Preview | FP.01 `planGroupDestination` (where each member goes) + FP.02 ghosts at those places |
| Destination Ghost | an FP.02 ghost at a future position |
| Placement Ghost | FP.06 Placement Ghost Preview (below) |
| Ghost Pose | an FP.02 ghost with `pose: 'clip'` (one image of an animation) |
| Drag-to-Orient | the facing (`forward`, `rotation`) set by dragging — input helper in FP.04 |

Parts: FP.06 Placement Ghost Preview (objects placed by the player: buildings, walls, decor); FP.01 Future Position (nav-mesh-agent.js, `docs/nav-group-formations.md`), FP.02 Ghost Renderer (this page), FP.03 ground markers, FP.04 Destination Ghost Preview with its C#, WarScript, JavaScript and WarNode API.

There is one solver: `planGroupDestination`. The checks of FP.01a (PR #733, Future Position Solver) are merged into it:
- the arrival point, checked with the agent's full radius (`occupied`);
- the ground at the destination: its medium and a slope under the Slope Limit (`surface`);
- the real elevation at the destination: ground, water it swims on, or ice, plus Base Offset;
- a path that really ends on the place (`unreachable`);
- each attempt with its reason, and a reason for every refusal (`no-valid-slot`, `no-free-slot`).

Ghosts, rings and lines stand on the relief of the destination. On flat scenes without a heightfield, navigation keeps the unit's own height, which is therefore where it will stand.

## FP.02 — Ghost Renderer

`js/core/ghost-preview.js` draws translucent stand-ins ("ghosts") of real objects where they would stand: the destination of a formation, a placement, a planned move.

```js
import {showGhosts,clearGhosts} from './ghost-preview.js';
showGhosts('formation',[{source:unit,x:640,y:320,rotation:90,pose:'rest',opacity:.45,tint:'#5ec8ff',tintStrength:.65,castShadows:false}]);
clearGhosts('formation');
```

| Field | Default | Meaning |
|---|---|---|
| `source` | — | The object (or its id) whose look the ghost takes: model, sprite, materials. |
| `x`, `y` | — | Where the ghost stands, in scene pixels: the centre on the ground in 3D, the sprite pivot in 2D (as `agentPoint`). |
| `elevation3d` | the source's, when first drawn | Height in 3D. Like the facing, it never follows the source afterwards. |
| `rotation` | the source's, when first drawn | The ghost's own facing, in degrees. It never follows the source afterwards. |
| `pose` | `'rest'` | `'rest'`: the first image of the animation the object starts with (as in the Scene view), or its bind pose. `'current'`: the source's pose this frame. `'clip'` with `clip` and `time`: one image of a named clip. `'bind'`: the T-pose. In 2D, the still poses show one image of the sprite's animation. |
| `opacity` | from `state` (`.45`; `.6` invalid) | 0–1. |
| `state` | `'neutral'` | The convention of placement and formation previews in games: `'neutral'` light blue, `'valid'` green, `'invalid'` red and a little more opaque. An explicit `tint` or `opacity` wins. |
| `tint`, `tintStrength` | from `state`, `.65` | The colour the ghost is pulled towards, so it never passes for the real object. `tint: null` keeps the source's colours. |
| `pulse` | `0` | Pulses per second of the opacity (up to 4), to draw the eye; 0 keeps it steady. |
| `castShadows` | `false` | A ghost never receives a shadow. |

A ghost is not a GameObject. It is not in the scene, is never saved, has no collider, Rigidbody, script or navigation, and physics, picking and `Animator.cullingMode` never see it. Groups are named per tool. Every ghost is removed when Play stops.

Browser test: `scripts/test-ghost-preview-browser.mjs` covers the 3D Scene view and Play (on an animated skinned GLB) and 2D Scene and Play.

## FP.03 — Ground markers

`js/core/ground-markers.js` draws, in 2D and 3D, temporary marks on the ground with the Line Renderer's strip renderer: `ring` (solid or dashed, around a point or under an object it follows), `line`, `path` and `arrow`. Like ghosts, markers live in named groups, are never entities and are removed when Play stops. Scripts: `Markers.Rings(GameObject[] targets, "#rrggbb")` puts a ring under each object and follows it (a selection); `Markers.Clear()`.

## FP.04 — Destination Ghost Preview

`js/core/destination-preview.js` links the parts. While the player is still choosing, `previewGroupDestination` computes the plan (FP.01) and shows, for each member:
- a ghost at its future place, facing the formation: green where it can go, red where it cannot (FP.02);
- a dashed ring under the ghost and a dashed line from the member to it, with an arrow for the facing (FP.03).

Nothing is ordered. Call it again as the pointer moves: the same preview is updated. `confirmGroupDestination` gives exactly the plan shown as orders. **FP.05:** if the scene has changed since the preview, each place is checked again with the same check as the plan (`checkGroupPlace`). A place is never moved. A member whose place has become invalid (`occupied`, `surface`, `unreachable`) gets no new order and keeps its previous one. The reason is in the result. Each member goes to the place of its ghost, the members refused in red are not ordered, and every member turns to the formation's facing once it has arrived (`applyGroupPlan {face:true}`). `cancelGroupDestination` removes the preview without giving any order.

Navigation details:
- Planning a group never lets its own members block one another: they leave together.
- Automatic re-paths keep the arrival facing.
- The moving agents' clearance now matches the path planner's (0.8 × radius). A stricter check could stop an agent on the path it had been given, and lock two agents for ever.

### C# and WarScript (Unity axes)

| Call | Does |
|---|---|
| `Navigation.PreviewGroupDestination(GameObject[] group, Vector3 center, string shape, float spacing, Vector3 forward)` | Shows or updates the preview. `forward = Vector3.zero`: facing from the group towards the centre. Returns how many places are reachable. |
| `Navigation.GetPreviewDestination(GameObject unit)` | Where that unit's ghost stands (metres). |
| `Navigation.ConfirmGroupDestination()` | Gives the plan shown. Returns how many units were sent. |
| `Navigation.CancelGroupDestination()` | Removes the preview. |
| `Input.GetMouseButtonDownPosition(int button)` | Where that button was last pressed (Unity screen pixels). With `Input.mousePosition`, it gives a drag: orient a formation, draw a selection rectangle. |

The engine provides the tools. The game decides the inputs, the selection and what a move means. The browser test's own game script is a complete example: a left drag selects, a right press shows the preview, a right drag orients it and releasing the button confirms. See `.validation-tools/destination-preview/Commander.cs`, written by `scripts/test-destination-preview-browser.mjs`. The test runs in an exported game with real mouse events.

Fixed on the way, for every 3D game:
- **Mouse in 3D scripts.** The WebGL canvas covered the canvas the scripts listened to, so in 3D `Input.mousePosition`, `GetMouseButton` and `ScreenPointToRay(Input.mousePosition)` saw no click and no movement.
- **Mouse button numbers.** They now follow Unity: `GetMouseButton(1)` is the right button, 2 the middle one.
- **`Camera.WorldToScreenPoint` in 3D.** It works with the live game camera; it used to be 2D only.

### JavaScript (isolated Worker)

The Worker cannot read the page or cast rays, so every frame the engine gives it a read-only snapshot (`script-pointer-snapshot.js`):
- the mouse: `ctx.Input.mousePosition`, `GetMouseButton` / `Down` / `Up` and `GetMouseButtonDownPosition`, with Unity numbers and Unity screen pixels;
- the world point under the mouse, `ctx.Input.MouseGround()`, and under a press point, `ctx.Input.MouseGroundAtPress(button)`. C# gets the same point from `Camera.ScreenPointToRay` and `Physics.Raycast`. The value is null when nothing is there;
- the screen position of tagged objects: `ctx.FindObjectsWithTag(tag)` and `ctx.Camera.ScreenPositionOf(object)`.

The preview calls are the same as in C#: `ctx.Navigation.PreviewGroupDestination(units, center, shape, spacing, forward)`, `ConfirmGroupDestination()`, `CancelGroupDestination()`, `ctx.Markers.Rings(units, color)` and `Clear()`. The engine runs them after the frame, with the same API. Points use the JavaScript coordinates: metres, 3D x / height / z, 2D x / y.

### WarNode (Blueprint)

- Events **Bouton de souris pressé / maintenu / relâché** (`mouseDown`, `mouseHeld`, `mouseUp`, with the button number).
- **Sélection · rectangle tracé à la souris** (`selectInDragRect`): adds a tag to the tagged objects inside the dragged rectangle, removes it from the others, and puts rings under the selection.
- **Destination · aperçu au clic, glisser pour orienter** (`previewGroupAtPointer`): previews the group of a tag at the ground point where the button was pressed, facing the drag (from a minimal distance).
- **Destination · confirmer l'aperçu** and **annuler l'aperçu** (`confirmGroupDestination`, `cancelGroupDestination`).

### 2D readability

In 2D, a plain-colour sprite is pulled towards the ghost's colour, as in 3D: a multiply only darkens, and a dark ghost vanishes on a ground of the same hue. Every 2D ghost also has a glow of its colour around its silhouette, so a green ghost stays readable on grass.

### Tests

- `scripts/test-destination-preview-browser.mjs`: 3D, in an exported game, with the real mouse and a C# game script.
- `scripts/test-destination-preview-2d-browser.mjs`: 2D and isometric, in exported games, with the real mouse and WarNode.
- `tests/fp04-javascript-parity.test.mjs`: the real Worker code runs the same flow.
- `tests/fp04-warnode-parity.test.mjs`: the four nodes.

## FP.06 — Placement Ghost Preview

For objects that do not walk there: a building, a wall, a piece of decor placed by the player. `js/core/placement-preview.js` shows a ghost of the object to place:
- the ghost stands on the point, snapped and turned;
- it is green where it fits, red where it is blocked or where the game refuses the place;
- its footprint is outlined on the ground. It is the very area the overlap test checks.

The rule is the editor brush's, `placementBlockedBy`. Ground, cameras, lights, UI and hidden objects never block.

Confirming places a copy exactly where the ghost stood, as `Instantiate` makes it (children and scripts copied). The place is checked again first: if the scene has changed and the place is now blocked, or if the preview was red, nothing is created. Cancelling removes the preview. Every preview is removed when Play stops.

| C#, WarScript (Unity axes) | Does |
|---|---|
| `Placement.Preview(GameObject source, Vector3 point, float rotationY = source's, float grid = 0, bool allowed = true)` | Shows or updates the ghost and creates nothing. In 3D the object's base stands on the point (the ground the player aims at); in 2D its foot does, on the isometric diamond under it. `allowed = false` lets the game refuse a place for its own reasons, such as cost or territory: the ghost is then red. Returns whether the place is free. |
| `Placement.GetPreviewPosition()` | The snapped point. |
| `Placement.Confirm()` | The copy, or `null` if nothing was created. |
| `Placement.Cancel()` | Removes the ghost. |

- **JavaScript:** `ctx.Placement.Preview(source, point, rotation, grid, allowed)`, `Confirm()` and `Cancel()`. The point is usually `ctx.Input.MouseGround()`, with its height set by the script.
- **WarNode:** the nodes **Placement · aperçu sous la souris** (object id, grid, rotation, height), **Placement · confirmer** and **Placement · annuler**. Leave the height empty to stand on whatever is under the mouse (stacking); give a number to stand at that height (the ground).

The game decides the object, the inputs, the costs, any extra rule, and the placement surface and height. Certification, evidence and the planned customizable footprint (rectangle, diamond, circle, polygon): `docs/fp06-placement-certification.md`.

Tests:
- `tests/fp06-placement-preview.test.mjs`: core, C#, JavaScript (real Worker code) and WarNode.
- `scripts/test-placement-preview-browser.mjs`: exported games with the real mouse and keyboard. In 3D, a C# `Builder.cs` game script, seen from a perspective camera and from an **isometric 3D camera** (orthographic, turned 45°, tilted 35.26°); in isometric 2D, WarNode only. Isometric is not only 2D / 2.5D.

### Exact arrival

A NavMeshAgent now stops exactly on its destination: the last corner of its path, when the step is clear. It used to brake past it with no target and stop up to half a frame of travel away, more at a low frame rate. In the browser tests, every unit now stands on its ghost (0 cm), with the perspective camera, the isometric 3D camera and in 2D. `scripts/test-destination-preview-browser.mjs` runs its flow with both 3D cameras.

## FP.07 — Placement Footprint

An object's ground area for placement, **independent of its visual size**: a roof that overhangs, a round tower, an isometric house over several diamonds, a yard around a building. Add the **Placement Footprint** component (Inspector › Navigation).

| Field | Meaning |
|---|---|
| Forme | Rectangle, diamond, circle, or convex polygon. A concave polygon is replaced by its convex hull, with a warning in the Inspector. |
| Largeur, Profondeur | 0 = the object's own size. In 2D, the depth defaults to half the width (the 2:1 ground of isometric maps): a sprite's height is visual, not ground. |
| Rayon | Of the circle. 0 = half of the smaller side. |
| Polygone | `x,z ; x,z ; …` around the object's centre (3D, metres) or its foot (2D, pixels). |
| Décalage X / Z | Moves the footprint relative to the object. |

The footprint turns with the object. **One definition** is used everywhere:
- by the overlap test (`placementBlockedBy`), so by the editor brush, `Placement.CanPlace` / `BlockedBy` and the Placement Ghost Preview;
- by the outline on the ground: the preview, the editor brush, and the selected objects in the Scene view (editor only, through `editorServices`; never in an exported game).

**Editor outlines stay in the Scene view.** The yellow outline of the selected objects and the editor brush outline are *editor-only* marker groups (`showMarkers(key, markers, {editorOnly:true})`, `ground-markers.js`). They are drawn only in a pass of the editor's Scene view: never in the Game view (the Game tab, or the detached Game view, in Edit or in Play), never in an exported game. This does not depend on the order in which the passes are drawn. The player's own placement preview (FP.06) is not editor-only: it still shows in the Game view and in the game.

**Neutral by default (WL-COMPAT-001):** without the component, an object keeps its historical footprint, the turned rectangle (3D) or the rectangle / diamond under its foot (2D). A test compares 400 random cases: a default-size rectangle footprint gives exactly the historical answer.

Tests:
- `tests/fp07-placement-footprint.test.mjs`;
- `scripts/test-footprint-views-browser.mjs`: 2D, 2.5D isometric, 3D perspective and 3D isometric. The outline is drawn in the Scene view (Edit, and Play) and is absent from the Game tab and from the detached Game view (Edit and Play), while the player's placement preview still shows in the Game view. The player bundle carries no editor gizmo.
- `scripts/test-placement-footprint-browser.mjs`: exported 3D games, real mouse and keyboard, perspective and isometric cameras. At the same point, a square tower is red and a round tower (circle footprint) is green and built there.

Evidence: `docs/validation/fp07-footprint/`.
