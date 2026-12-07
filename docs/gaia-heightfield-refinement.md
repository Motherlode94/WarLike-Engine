# EXC.02a — Terrain resolution diagnostics and refinement

Editor-side preview and explicit apply of whole-tile integer refinement. Preserves source grid samples, extent, v1 schema and paint by nearest sample. Bilinear interpolation preserves the height query, not necessarily every triangle of the old render mesh. Stale/modified plans rejected; exact descriptor restoration on reverse. Existing 257 limit unchanged. No local submesh or streaming, no Inspector or runtime integration yet. CI pending.
