# UI.DOCK — Every window movable, as in Unity (plan)

Owner's request (12/12/2026): "suis unity, tous les fenêtres sont bougeables", after a screenshot of the detached
Game view (a "Jeu" tab next to "Scène" **and** a separate docked panel with its own "Jeu" header, three rows of
settings, "Détacher / Ancrer / Fenêtre séparée" buttons).

Status (12/12/2026, branch `feat/unity-docking`, no PR yet):
- done — Game view as a tab: one « Jeu » tab (in the Game area while it has one), tab « ⋮ » / right-click menu,
  one-row toolbar (`test-game-view-detached-browser`);
- done — Hierarchy, Inspector, Project: three dock slots (left, right, under the Scene), each a tab stack; drag a
  title onto a docked panel (joins its tabs), onto the left/right edge or the bottom of the Scene area (docks
  there), elsewhere (floats); emptied slots give their space to the Scene; saved in `warlike.workspace.layout.v1`
  (`slots`, `slotTabs`), old layouts open unchanged (`test-dock-slots-browser`);
- done — UI.DOCK.02: Console, Animation, Timeline, SpriteFrames, TileMap and TileSet dragged out of the Project tab
  bar become windows that dock, stack and float like the other panels; dropped on the Project tab bar they go back;
  a tab dragged out of a stack floats; Unity's tab menu (« ⋮ » or right click): Agrandir, Fermer l’onglet, Ajouter
  un onglet (`test-dock-views-browser`);
- done — UI.DOCK.03: Unity splits (areas in a column or a row, resizable), the Scene is a window
  (`test-dock-splits-browser`, `test-dock-scene-browser`);
- done — UI.DOCK.04: the Game view is a window of the same docking (no window manager of its own): same tab group
  as the Scene (Jeu shows the game camera without Play), beside it, under it, anywhere, floating on request;
  Tester focuses it, Arrêter gives back the tabs, Maximize on Play only in Play (`test-game-window-browser`);
- done — UI.DOCK.05: the docking is the only window manager. Blueprint, C# Runtime, Script Studio, Squelette,
  Animator, FX, Lighting, Qualité graphique and MCP open as before, then dock, stack, float, resize and keep their
  place; their own window binding stays inactive (`test-dock-tools-browser`). Not windows, so not docked: the
  Placement overlay inside the Scene view, the Gaia creation wizard (modal), the external assets section of Project.
- done — UI.DOCK.06: a Game view left floating over the Scene by an older layout goes back to the « Scène | Jeu »
  tabs once (`upgradeGameViewToTabs`, key `warlike.gameView.tabs-upgrade.v3`, backup `warlike.gameView.before-tabs.v3`,
  only the two editor-preference keys); a floating Game chosen afterwards is kept; Play activates « Jeu », Stop gives
  back « Scène » (`test-game-window-browser`, `tests/scene-game-dock.test.mjs`).

## What Unity does (target)

- Every window is a **tab** in a dock area. Drag a tab: drop it in another tab strip (group), on an edge of an
  area (split left/right/top/bottom), or outside (floating window). Drop it back to dock it again.
- **Scene and Game are tabs like any other.** Game docked beside Scene = two areas side by side, each with its
  own tab. No second "Game" entry anywhere.
- Game view toolbar: **one thin row** under the tab — Display, aspect, Scale, Maximize on Play, Mute Audio,
  Stats, Gizmos. No extra header, no "Détacher / Ancrer" buttons (dragging the tab does it).
- Tab context menu: Maximize, Close Tab, Add Tab (open another window in this area).
- Window ▸ Layouts: Default, saved layouts, Revert Factory Settings.

## Current state (inventory, origin/main at 12/12)

| Window | How it lives today | Movable like Unity? |
|---|---|---|
| Hierarchy, Inspector, Project | `js/ui/docking.js` (`panelMap`): fixed columns, float, tab groups | Partly: float + group, no drop on edges, no split |
| Scene | main viewport, `#sceneTab` | No (fixed centre) |
| Game | `#gameTab` in the Scene tab strip **and** `#gameViewWindow` (`js/ui/game-view-window.js`): its own docking (dock right/bottom, floating, separate browser window) | Own system, duplicated entry |
| Console, Animation, Timeline, SpriteFrames | bottom tabs (`.bottom-tab`, `js/ui/workspace.js`) inside the Project area | No (fixed in the bottom strip) |
| Lighting, Graphics Quality, Procedural Model, Model Rig Import, Shortcuts, Placement, Script Studio, Skeletal Animation Studio, C# runtime | `creative-window` / `makeWindowResizable` (`js/ui/resizable-window.js`) floating windows | Float only, cannot dock |

Three separate systems (docking.js, game-view-window.js, resizable-window.js) and fixed bottom tabs.

## Plan

1. **One dock model** (`js/ui/dock-layout.js`, editor only): a tree of areas (split horizontal/vertical with
   sizes, or tab stack with an active tab) + floating windows. Each window is registered by id with a title and
   its DOM element; the model only moves elements, never their content (WL-COMPAT-001: no project data touched).
2. **Drag a tab** anywhere: drop zones shown while dragging (centre = add to stack, edges = split, outside =
   floating). Same code for every window, Scene and Game included.
3. **Game view becomes a tab**: remove the duplicated `#gameTab`/panel pair; its settings move into one
   toolbar row. The detached-view rendering (`game-view-detached.js`, two passes) is kept as is: only its host
   changes. "Separate browser window" stays available from the tab menu.
4. **Bottom tabs and floating tools** register in the same model (Console, Animation, Timeline, SpriteFrames,
   Lighting, …), so they can be docked anywhere too.
5. **Layouts**: saved in a new versioned key (`warlike.workspace.dock.v1`). One-time, idempotent migration from
   `warlike.workspace.layout.v1` (+ the Game view's `warlike.gameView.detached.v1`), with a backup of the old
   keys; "Réinitialiser la disposition" and "Restaurer la disposition précédente" kept. No project or save key
   touched.

## Tests to write (browser, Chromium)

- Drag each window's tab into another stack, onto each edge, out to floating, and back; reload: layout kept.
- Scene + Game side by side: one Game tab only; toolbar one row; the game runs in Play whichever has focus;
  the editor outline (FP.07) stays in the Scene view only (`test-footprint-views-browser`).
- Migration: old layout keys → new layout once; second run changes nothing; corrupted key → default layout,
  old key preserved.
- Existing tests kept green: `test-game-view-detached-browser`, `tests/legacy-editor-layout-migration.test.mjs`,
  docking tests.
- 2D and 3D projects, older saves opened (WL-COMPAT-001 checklist).

## Lots

- UI.DOCK.01 — dock model + tab drag/drop for Hierarchy, Inspector, Project, Scene, Game; Game view as a tab
  with a one-row toolbar; migration.
- UI.DOCK.02 — Console, Animation, Timeline, SpriteFrames and the floating tool windows in the same model;
  Window ▸ Layouts.
