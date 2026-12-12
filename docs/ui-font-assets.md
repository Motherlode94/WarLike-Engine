# UI.01b — Project font assets

Import local WOFF2, TTF or OTF files from Project > Assets / Fonts, or from the text Inspector. The browser validates the actual font before import. Assign a shared asset to a text element via its Inspector selector.

The optional project `fontAssets` array contains records of schema `warlike.font.v1`, with ID, name, variant metadata and embedded data. Text elements refer to the ID with `fontAssetId`. Existing inline `fontData` remains a fallback when a reference is missing; the system font can be restored explicitly. No network URL is required. Identical encoded sources are deduplicated.

Limits: 512 KiB per file, 64 assets per project, 4 MiB encoded registry and 64 loaded faces per document. Variant labels are metadata, not automatic style-face selection. This lot does not implement font deletion, renaming or Library synchronization. Import validation is not a license grant.

Unit tests exercise envelope validation, deduplication, reference fallback, limits and project serialization. Browser Editor/Play/export, real font rendering, old project reopen and undo/persistence must still be verified; synthetic test headers are not real fonts. No generated player bundle in the PR.
