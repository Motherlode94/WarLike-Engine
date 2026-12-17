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

## MESHY.05 — 75 GLB converted from FBX

The 75 FBX sources were converted with `scripts/assets/convert-meshy-fbx.py` (Blender 5.3.1, `bpy` module; the script targets Blender 4.x and ran without error). Each `<name>.glb` sits next to its `<name>.fbx`. The original sidecar PNG textures are embedded unchanged: every embedded image was compared pixel by pixel with its source PNG (base colour, normal, emission; roughness in the green channel and metallic in the blue channel of the glTF metallic-roughness image) with zero difference. None of the 75 FBX carries a skeleton or an animation, so the 16 character GLB are static T-pose meshes.

Records use `sourceFormat: "fbx"`. `normalizedSize` is measured from the GLB bounds, as for the 33 native records. The 16 characters use the 1.8 m height anchor on Y. Other models use the nominal largest-axis anchors below. These are **design estimates for review**, not measured dimensions.

| Model | Anchor (m) | Axis |
|---|---:|---|
| `at4-rocket-launcher` | 1.0 | largest |
| `atgm-reinforced-tripod-launcher` | 1.3 | largest |
| `javelin-missile-launcher` | 1.2 | largest |
| `manpads-missile-launcher` | 1.5 | largest |
| `rotary-grenade-launcher` | 0.8 | largest |
| `drum-squad-machine-gun` | 1.1 | largest |
| `heavy-50cal-tripod-mg` | 1.7 | largest |
| `heavy-support-machine-gun` | 1.25 | largest |
| `infantry-mortar-81mm` | 1.3 | largest |
| `military-service-pistol` | 0.39 | largest |
| `ak12-tactical-rifle` | 0.94 | largest |
| `battle-rifle-762` | 1.05 | largest |
| `bullpup-assault-rifle` | 0.76 | largest |
| `cqb-compact-carbine` | 0.75 | largest |
| `tactical-assault-rifle` | 0.9 | largest |
| `combat-tactical-shotgun` | 1.0 | largest |
| `compact-smg-pdw` | 0.55 | largest |
| `anti-materiel-rifle-50cal` | 1.45 | largest |
| `sniper-rifle` | 1.2 | largest |
| `a10-cas-attack-plane` | 17.5 | largest |
| `heavy-air-superiority-fighter` | 22 | largest |
| `heavy-tactical-bomber` | 34 | largest |
| `modern-fighter-jet` | 15 | largest |
| `su57-felon-fighter` | 20 | largest |
| `strategic-heavy-cargo-plane` | 75 | largest |
| `tactical-transport-aircraft` | 40 | largest |
| `mlrs-rocket-launcher` | 7 | largest |
| `mobile-mortar-carrier` | 6.5 | largest |
| `mobile-sam-launcher` | 9 | largest |
| `self-propelled-howitzer` | 11 | largest |
| `combat-drone-uav` | 11 | largest |
| `ground-recon-ugv` | 1.2 | largest |
| `quadrotor-recon-drone` | 0.6 | largest |
| `apc-8x8-wheeled` | 7.5 | largest |
| `armored-field-ambulance` | 6 | largest |
| `centauro-tank-destroyer` | 8.5 | largest |
| `fuel-tanker-truck` | 9 | largest |
| `light-recon-4x4` | 4.5 | largest |
| `light-tactical-4x4` | 5 | largest |
| `m2-bradley-ifv` | 6.5 | largest |
| `main-battle-tank` | 9.5 | largest |
| `modern-ifv` | 7 | largest |
| `recovery-repair-vehicle` | 8.5 | largest |
| `supply-cargo-truck` | 8 | largest |
| `attack-helicopter` | 17 | largest |
| `transport-helicopter` | 20 | largest |
| `bipedal-combat-mecha` | 8 | largest |
| `aircraft-carrier` | 330 | largest |
| `guided-missile-destroyer` | 155 | largest |
| `fuel-refinery` | 30 | largest |
| `military-barracks` | 20 | largest |
| `tactical-depot-hangar` | 24 | largest |
| `tactical-hq-bunker` | 16 | largest |
| `military-prison-facility` | 40 | largest |
| `ciws-turret` | 4 | largest |
| `concrete-barricade` | 3 | largest |
| `roadside-checkpoint` | 10 | largest |
| `ammo-logistics-station` | 10 | largest |
| `supply-depot` | 14 | largest |

`military-service-pistol` is anchored at 0.39 m, about 1.8 times a real service pistol: at a realistic 0.22 m its thinnest axis would be 2.3 px, below the 4 px minimum placement dimension, and the clamp would break its proportions.

### Validation

- `tests/meshy-realistic-assets.test.mjs` covers the 108 records: registration, GLB headers, 25 MiB limit, manifest, proportions, anchors, embedded PNG textures.
- Real browser (Chromium, editor, 3D project): five converted models placed from the catalogue (main battle tank, France soldier, attack helicopter, AK-12 rifle, CIWS turret); the five GLB loaded with HTTP 200, textures displayed, no page error.
- Play and Web export of the converted models have **not** been executed. The other 70 models have not been placed in the editor; eight of the 75 were inspected visually outside the engine.
