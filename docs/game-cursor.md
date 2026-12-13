# UI.05 — Game Cursor

In Project > Paramètres assets… > Game Cursor, enter an existing 2D asset ID, hotspot X/Y in source pixels (0–127), and Visible. Empty ID preserves the historical browser and UI cursor styles. Prefer small cursor PNG assets (32–128 px), with transparent backgrounds and hotspots inside the image. Browser size/format restrictions still apply; CSS falls back to auto for unsupported images, and missing catalog IDs retain historical behavior.

The Web WarScript API exposes a WarLike-specific string-ID overload:

```csharp
Cursor.SetCursor("cursor-attack", new Vector2(8f, 8f));
Cursor.visible = false;
Cursor.visible = true;
Cursor.SetCursor("", Vector2.zero);
```

Runtime overrides are separate from project data; Play initializes the authored defaults and Stop restores ordinary editor cursors. The override is scoped to the game viewport (including its UI), not the document or other editor windows. Scene view and detached editor view are excluded. Export resource reduction scans project data and literal script references; dynamically constructed IDs must be included in exported assets. Cursor assets are not imported by this lot; use an existing catalog sprite. The API does not implement Unity Texture2D/CursorMode overloads, pointer lock, software cursors, detached Game-window support or native C# / JS worker parity. Unit tests added; browser and offline export acceptance remain required.
