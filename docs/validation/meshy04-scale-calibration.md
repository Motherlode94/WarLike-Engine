# MESHY.04 — Nominal placement scale

Scope: the 33 existing native GLB records only. No binary, ID, URL, renderer, prefab or saved scene is changed. The 72 FBX conversions require their own measured bounds before registration.

The engine's placement convention is 64 pixels per metre (see scripts/assets/measure-model-sizes.mjs). Each character uses a nominal standing height of 1.8 m on the Y axis, including its rigged variant. Each other model uses a nominal largest-axis extent from the table below. These are **design estimates for review**, not surveyed dimensions, manufacturer specifications or measured physical dimensions of the fictional assets.

| Model or family | Anchor (m) | Axis |
|---|---:|---|
| All 20 character files | 1.8 | Y |
| Command tower | 12 | largest |
| Communications HQ | 12 | largest |
| Field camp tents | 12 | largest |
| Fuel depot outpost | 14 | largest |
| Helipad outpost | 20 | largest |
| Radar station | 12 | largest |
| Vehicle hangar | 18 | largest |
| Walled compound | 24 | largest |
| Autocannon emplacement | 4 | largest |
| Turret emplacement | 4 | largest |
| Fixed-wing recon UAV | 3 | largest |
| FPV quadcopter | 0.45 | largest |
| ATGM tripod launcher | 1.3 | largest |

For measured normalizedSize vector r and anchor axis k, placeSize[i] = r[i] * 64 * anchorMetres / r[k]. The existing catalog dimensions3d function rounds to integer placement units. Each exact dimension is at least 4 px, so the existing minimum clamp does not apply. This retains proportions up to integer rounding. The bounds helper does not evaluate animated skin deformation.

## Validation

- Metadata generation checked all 33 records for positive finite values, valid anchors and the minimum placement dimension.
- Extended tests compare source GLB bounds to normalizedSize and verify uniform scaling, rounding and anchor values.
- Full checkout tests, typecheck, real browser placement and export have **not** been executed in this session. They are required before certification. Inspect old scenes to confirm stored dimensions remain unchanged; inspect new placements and paired static/rigged variants. Adjust nominal anchors against owner-approved visual references where needed.
- No claims of completed FBX conversion or exact physical scale.
