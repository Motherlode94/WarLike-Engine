# UI.04b — Interactive Mini-map coordinates

Enable the Mini-map's Inspector option Clic sur la mini-map (écran). In Play, a primary pointer click writes two numeric Blueprint globals in scene metres, then emits the configured eventName (or ui:minimap:<object ID>). Default variable names: minimap_<ID>_x and minimap_<ID>_y. Custom names must be distinct and safe. Scripts and graphs can read the coordinate pair and decide whether to move a camera, set a target or do nothing. No gameplay policy or camera movement is built in.

Screen-space hit conversion accounts for the UI rectangle, scaling, rotation and clipping. Disabled or hidden maps, blocked raycasts and Edit mode do not accept clicks. World Space and 3D Screen Space Camera interaction are not enabled in this lot; their marker display is unchanged. Existing display-only maps remain unchanged until explicitly enabled. No keyboard navigation or drag/pan behavior in this lot.

The existing Render Texture project document is not a runtime render target. A real independent secondary camera render pass requires separate work (UI.04c); this change does not implement it.

Unit tests exercise coordinate conversion, bounds, interaction guards and signal ordering. Real browser input and exported game acceptance remain required.
