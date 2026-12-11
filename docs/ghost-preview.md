# Future Position & Ghost Preview System

A generic system (WL-ENGINE-001) to show, before anything is committed, where objects will be and what they will look like there. It shows; it never gives an order. Games use it under several names, all built from the same pieces:

| Use in games | What it is here |
|---|---|
| Formation Preview | FP.01 `planGroupDestination` (where each member goes) + FP.02 ghosts at those places |
| Destination Ghost | an FP.02 ghost at a future position |
| Placement Ghost | an FP.02 ghost with `state: 'valid'` / `'invalid'` |
| Ghost Pose | an FP.02 ghost with `pose: 'clip'` (one image of an animation) |
| Drag-to-Orient | the facing (`forward`, `rotation`) set by dragging — input helper in FP.04 |

Parts: FP.01 Future Position (nav-mesh-agent.js, `docs/nav-group-formations.md`), FP.02 Ghost Renderer (this page), FP.03 Path Renderer, FP.04 C#, WarScript, JavaScript and WarNode API.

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

Nothing is ordered. Call it again as the pointer moves: the same preview is updated. `confirmGroupDestination` gives exactly the plan shown as orders. Each member goes to the place of its ghost, the members refused in red are not ordered, and every member turns to the formation's facing once it has arrived (`applyGroupPlan {face:true}`). `cancelGroupDestination` removes the preview without giving any order.

Navigation details:
- Planning a group never lets its own members block one another: they leave together.
- Automatic re-paths keep the arrival facing.
- The moving agents' clearance now matches the path planner's (0.8 × radius). A stricter check could stop an agent on the path it had been given, and lock two agents for ever.

### Scripts (C#, WarScript with Unity axes)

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
