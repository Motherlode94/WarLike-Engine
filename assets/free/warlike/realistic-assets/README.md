# Realistic assets — WarLike

Modèles militaires réalistes (générés avec Meshy AI), rangés par catégorie.

## Conventions

- Un dossier par modèle, nommé en `kebab-case` : `<catégorie>/<sous-catégorie>/<nom>/`.
- Les fichiers reprennent le nom du dossier : `<nom>.fbx` ou `<nom>.glb`.
- Textures PBR : `<nom>_basecolor.png`, `_normal.png`, `_metallic.png`, `_roughness.png`, `_emission.png`. Les FBX contiennent aussi leurs textures intégrées (`model.fbm/`).
- Modèles FBX : chaque `<nom>.fbx` a son `<nom>.glb` à côté, converti par `scripts/assets/convert-meshy-fbx.py` (Blender). Les textures PNG d’origine y sont intégrées sans modification (métal et rugosité réunis dans une même image, comme le veut le format glTF). Ils sont inscrits au catalogue du moteur (MESHY.05, `js/assets/warlike-realistic-assets.js`).
- Personnages GLB : `<nom>.glb` = mesh statique en T-pose, `<nom>_rigged.glb` = version avec squelette (skin + animation).
- Limite Cloudflare Pages : aucun fichier ne doit dépasser 25 Mio (`tests/pages-deploy-limits.test.mjs`). Les GLB livrés par Meshy (8192 px, 30 à 65 Mo) ont été optimisés : textures intégrées ramenées à 4096 px en JPEG (qualité 90, 95 pour les normales), poids de skinning en octets normalisés (format glTF standard, somme exacte de 1). Géométrie, UV, squelettes et animations sont inchangés ; les originaux restent dans l’historique git.

## Arborescence

```
characters/  nations/ (soldats par pays, FBX) · factions/ (insurgés, PMC, équipages, FBX) · generic/ (GLB statique + riggé)
weapons/     rifles/ · sniper-rifles/ · machine-guns/ · smgs/ · shotguns/ · pistols/ · launchers/ · mortars/
vehicles/    ground/ · artillery/ · aircraft/ · helicopters/ · naval/ · drones/ · mecha/
structures/  bases/ · defenses/ · logistics/
```

## Inventaire

### characters/factions

| Modèle | Format | Textures séparées |
|---|---|---|
| `hostile-commando` | FBX + GLB | basecolor, metallic, normal, roughness |
| `pmc-mercenary` | FBX + GLB | basecolor, metallic, normal, roughness |
| `rebel-insurgent` | FBX + GLB | basecolor, metallic, normal, roughness |
| `vehicle-crew` | FBX + GLB | basecolor |

### characters/generic

| Modèle | Format | Textures séparées |
|---|---|---|
| `insurgent-masked` | GLB + GLB riggé | — |
| `operator-black` | GLB + GLB riggé | — |
| `pilot-flight-suit` | GLB + GLB riggé | — |
| `sniper-ghillie` | GLB + GLB riggé | — |
| `soldier-light-uniform` | GLB + GLB riggé | — |
| `soldier-multicam-backpack` | GLB + GLB riggé | — |
| `soldier-multicam-kneepads` | GLB + GLB riggé | — |
| `soldier-olive-backpack` | GLB + GLB riggé | — |
| `soldier-olive-heavy-vest` | GLB + GLB riggé | — |
| `special-ops-nvg` | GLB + GLB riggé | — |

### characters/nations

| Modèle | Format | Textures séparées |
|---|---|---|
| `china-pla-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `drc-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `france-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `germany-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `iran-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `iraq-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `israel-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `japan-jsdf-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `russia-rifleman` | FBX + GLB | basecolor, metallic, normal, roughness |
| `ukraine-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `usa-army-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `usa-soldier` | FBX + GLB | basecolor, metallic, normal, roughness |

### structures/bases

| Modèle | Format | Textures séparées |
|---|---|---|
| `command-tower` | GLB | — |
| `communications-hq` | GLB | — |
| `field-camp-tents` | GLB | — |
| `fuel-depot-outpost` | GLB | — |
| `fuel-refinery` | FBX + GLB | basecolor, metallic, normal, roughness |
| `helipad-outpost` | GLB | — |
| `military-barracks` | FBX + GLB | basecolor, metallic, normal, roughness |
| `military-prison-facility` | FBX + GLB | basecolor, metallic, normal, roughness |
| `radar-station` | GLB | — |
| `tactical-depot-hangar` | FBX + GLB | basecolor, metallic, normal, roughness |
| `tactical-hq-bunker` | FBX + GLB | basecolor, metallic, normal, roughness |
| `vehicle-hangar` | GLB | — |
| `walled-compound` | GLB | — |

### structures/defenses

| Modèle | Format | Textures séparées |
|---|---|---|
| `autocannon-emplacement` | GLB | — |
| `ciws-turret` | FBX + GLB | basecolor, metallic, normal, roughness |
| `concrete-barricade` | FBX + GLB | basecolor, emission, metallic, normal, roughness |
| `roadside-checkpoint` | FBX + GLB | basecolor, emission, metallic, normal, roughness |
| `turret-emplacement` | GLB | — |

### structures/logistics

| Modèle | Format | Textures séparées |
|---|---|---|
| `ammo-logistics-station` | FBX + GLB | basecolor, metallic, normal, roughness |
| `supply-depot` | FBX + GLB | basecolor, metallic, normal, roughness |

### vehicles/aircraft

| Modèle | Format | Textures séparées |
|---|---|---|
| `a10-cas-attack-plane` | FBX + GLB | basecolor |
| `heavy-air-superiority-fighter` | FBX + GLB | basecolor |
| `heavy-tactical-bomber` | FBX + GLB | basecolor |
| `modern-fighter-jet` | FBX + GLB | basecolor |
| `strategic-heavy-cargo-plane` | FBX + GLB | basecolor, metallic, normal, roughness |
| `su57-felon-fighter` | FBX + GLB | basecolor, metallic, normal, roughness |
| `tactical-transport-aircraft` | FBX + GLB | basecolor, metallic, normal, roughness |

### vehicles/artillery

| Modèle | Format | Textures séparées |
|---|---|---|
| `mlrs-rocket-launcher` | FBX + GLB | basecolor |
| `mobile-mortar-carrier` | FBX + GLB | basecolor |
| `mobile-sam-launcher` | FBX + GLB | basecolor |
| `self-propelled-howitzer` | FBX + GLB | basecolor |

### vehicles/drones

| Modèle | Format | Textures séparées |
|---|---|---|
| `combat-drone-uav` | FBX + GLB | basecolor |
| `fixed-wing-recon-uav` | GLB | — |
| `fpv-quadcopter` | GLB | — |
| `ground-recon-ugv` | FBX + GLB | basecolor, emission, metallic, normal, roughness |
| `quadrotor-recon-drone` | FBX + GLB | basecolor, emission, metallic, normal, roughness |

### vehicles/ground

| Modèle | Format | Textures séparées |
|---|---|---|
| `apc-8x8-wheeled` | FBX + GLB | basecolor, metallic, normal, roughness |
| `armored-field-ambulance` | FBX + GLB | basecolor, emission, metallic, normal, roughness |
| `centauro-tank-destroyer` | FBX + GLB | basecolor, metallic, normal, roughness |
| `fuel-tanker-truck` | FBX + GLB | basecolor, metallic, normal, roughness |
| `light-recon-4x4` | FBX + GLB | basecolor, metallic, normal, roughness |
| `light-tactical-4x4` | FBX + GLB | basecolor |
| `m2-bradley-ifv` | FBX + GLB | basecolor, metallic, normal, roughness |
| `main-battle-tank` | FBX + GLB | basecolor |
| `modern-ifv` | FBX + GLB | basecolor |
| `recovery-repair-vehicle` | FBX + GLB | basecolor, metallic, normal, roughness |
| `supply-cargo-truck` | FBX + GLB | basecolor |

### vehicles/helicopters

| Modèle | Format | Textures séparées |
|---|---|---|
| `attack-helicopter` | FBX + GLB | basecolor |
| `transport-helicopter` | FBX + GLB | basecolor |

### vehicles/mecha

| Modèle | Format | Textures séparées |
|---|---|---|
| `bipedal-combat-mecha` | FBX + GLB | basecolor |

### vehicles/naval

| Modèle | Format | Textures séparées |
|---|---|---|
| `aircraft-carrier` | FBX + GLB | basecolor, metallic, normal, roughness |
| `guided-missile-destroyer` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/launchers

| Modèle | Format | Textures séparées |
|---|---|---|
| `at4-rocket-launcher` | FBX + GLB | basecolor, metallic, normal, roughness |
| `atgm-reinforced-tripod-launcher` | FBX + GLB | basecolor, metallic, normal, roughness |
| `atgm-tripod-launcher` | GLB | — |
| `javelin-missile-launcher` | FBX + GLB | basecolor, metallic, normal, roughness |
| `manpads-missile-launcher` | FBX + GLB | basecolor, metallic, normal, roughness |
| `rotary-grenade-launcher` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/machine-guns

| Modèle | Format | Textures séparées |
|---|---|---|
| `drum-squad-machine-gun` | FBX + GLB | basecolor, metallic, normal, roughness |
| `heavy-50cal-tripod-mg` | FBX + GLB | basecolor, metallic, normal, roughness |
| `heavy-support-machine-gun` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/mortars

| Modèle | Format | Textures séparées |
|---|---|---|
| `infantry-mortar-81mm` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/pistols

| Modèle | Format | Textures séparées |
|---|---|---|
| `military-service-pistol` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/rifles

| Modèle | Format | Textures séparées |
|---|---|---|
| `ak12-tactical-rifle` | FBX + GLB | basecolor, metallic, normal, roughness |
| `battle-rifle-762` | FBX + GLB | basecolor, metallic, normal, roughness |
| `bullpup-assault-rifle` | FBX + GLB | basecolor, metallic, normal, roughness |
| `cqb-compact-carbine` | FBX + GLB | basecolor, metallic, normal, roughness |
| `tactical-assault-rifle` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/shotguns

| Modèle | Format | Textures séparées |
|---|---|---|
| `combat-tactical-shotgun` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/smgs

| Modèle | Format | Textures séparées |
|---|---|---|
| `compact-smg-pdw` | FBX + GLB | basecolor, metallic, normal, roughness |

### weapons/sniper-rifles

| Modèle | Format | Textures séparées |
|---|---|---|
| `anti-materiel-rifle-50cal` | FBX + GLB | basecolor, metallic, normal, roughness |
| `sniper-rifle` | FBX + GLB | basecolor, metallic, normal, roughness |

## Correspondance avec les anciens noms

Pour retrouver un fichier d’origine (export Meshy ou GLB nommé par UUID). Le doublon `da44c00c-…-acead (1).glb`, identique octet pour octet à `da44c00c-…-acead.glb`, a été supprimé.

| Ancien chemin | Nouveau chemin |
|---|---|
| `297a6605-3651-4605-8041-091535640bf5.glb` | `structures/bases/fuel-depot-outpost/fuel-depot-outpost.glb` |
| `371e6e74-b519-4141-9d21-5c70b639693d.glb` | `characters/generic/soldier-olive-heavy-vest/soldier-olive-heavy-vest.glb` |
| `37e5957e-1902-4c0d-993d-34947981dbfb.glb` | `structures/bases/field-camp-tents/field-camp-tents.glb` |
| `38826474-1f7a-465c-84cc-8849c8e21aa9.glb` | `characters/generic/insurgent-masked/insurgent-masked.glb` |
| `3bdd05fc-b6bc-4fc6-891d-c09d4fb8798b.glb` | `characters/generic/soldier-multicam-backpack/soldier-multicam-backpack_rigged.glb` |
| `4e80ebf1-cba3-4f26-be60-d0789399f20d.glb` | `structures/bases/walled-compound/walled-compound.glb` |
| `4ff62f73-4af0-4e1f-b6a7-812bcf3c0079.glb` | `vehicles/drones/fpv-quadcopter/fpv-quadcopter.glb` |
| `53cdf5f1-f304-4662-a8bf-bc4aad30c533.glb` | `structures/bases/vehicle-hangar/vehicle-hangar.glb` |
| `5599fa8d-b946-4ef1-856a-aff21aa3b05f.glb` | `characters/generic/soldier-light-uniform/soldier-light-uniform.glb` |
| `611285d3-4d1e-40f2-bad2-d2efc7ce0f3a.glb` | `weapons/launchers/atgm-tripod-launcher/atgm-tripod-launcher.glb` |
| `643f87e1-e396-41c9-b684-fa2a704c781a.glb` | `vehicles/drones/fixed-wing-recon-uav/fixed-wing-recon-uav.glb` |
| `64742118-88be-4cbc-b35f-2d579b1b59d2.glb` | `structures/bases/command-tower/command-tower.glb` |
| `671886da-3bd8-4efd-b626-7720e498ef67.glb` | `characters/generic/soldier-olive-backpack/soldier-olive-backpack.glb` |
| `68159442-74a4-40a8-80cf-0cb067c4bb86.glb` | `characters/generic/sniper-ghillie/sniper-ghillie_rigged.glb` |
| `682dfa08-74ff-4acc-8729-7e6835d2d0b0.glb` | `characters/generic/soldier-multicam-backpack/soldier-multicam-backpack.glb` |
| `6cc8d89e-9989-4531-aa62-777925e8a4ba.glb` | `characters/generic/soldier-multicam-kneepads/soldier-multicam-kneepads_rigged.glb` |
| `6dbebfe5-d6de-4457-a9b1-b179f7fe4cef.glb` | `characters/generic/pilot-flight-suit/pilot-flight-suit_rigged.glb` |
| `6fbc5e2d-dfdd-4c7d-b498-b209dc9dded5.glb` | `characters/generic/special-ops-nvg/special-ops-nvg.glb` |
| `725a9955-eeb9-4608-b5ac-b416e26386d8.glb` | `structures/defenses/autocannon-emplacement/autocannon-emplacement.glb` |
| `7751d815-f3c5-4fb9-9f7b-72ff0d291774.glb` | `structures/defenses/turret-emplacement/turret-emplacement.glb` |
| `7a467f8b-d9a1-4b7c-8ff3-c1ca1c3546c0.glb` | `characters/generic/special-ops-nvg/special-ops-nvg_rigged.glb` |
| `891a6e52-630d-4085-a1d7-332a147407e0.glb` | `characters/generic/operator-black/operator-black.glb` |
| `97cb101b-a1f3-4933-989b-0311feb55afb.glb` | `characters/generic/operator-black/operator-black_rigged.glb` |
| `Meshy_AI_AT4_Rocket_Launcher_20261210_texture_73459fcb` | `weapons/launchers/at4-rocket-launcher` |
| `Meshy_AI_Bullpup_Assault_Rifle_20261210_texture_8cbf3cd2` | `weapons/rifles/bullpup-assault-rifle` |
| `Meshy_AI_CAS_Attack_Plane_A10_20261116_texture_a43ff392` | `vehicles/aircraft/a10-cas-attack-plane` |
| `Meshy_AI_Centauro_Tank_Destroyer_Lowpoly_20261210_texture_2d495e41` | `vehicles/ground/centauro-tank-destroyer` |
| `Meshy_AI_Combat_Drone_UAV_20261116_texture_8b631c73` | `vehicles/drones/combat-drone-uav` |
| `Meshy_AI_Combat_Tactical_Shotgun_20261210_texture_f57b0191` | `weapons/shotguns/combat-tactical-shotgun` |
| `Meshy_AI_Compact_Submachine_Gun_PDW_20261210_texture_a29cdc4f` | `weapons/smgs/compact-smg-pdw` |
| `Meshy_AI_Compact_Tactical_Carbine_CQB_Lowpoly_20261210_texture_e0835ed4` | `weapons/rifles/cqb-compact-carbine` |
| `Meshy_AI_Drum_Squad_Machine_Gun_20261210_texture_a0671bf7` | `weapons/machine-guns/drum-squad-machine-gun` |
| `Meshy_AI_Fuel_Tanker_Logistics_Truck_20261210_texture_04f7734b` | `vehicles/ground/fuel-tanker-truck` |
| `Meshy_AI_Guided_Missile_Destroyer_Lowpoly_20261210_texture_c0ad3ea2` | `vehicles/naval/guided-missile-destroyer` |
| `Meshy_AI_Heavy_50cal_Anti_Materiel_Rifle_Lowpoly_20261210_texture_40c48d56` | `weapons/sniper-rifles/anti-materiel-rifle-50cal` |
| `Meshy_AI_Heavy_ASF_Fighter_Jet_R37M_20261116_texture_31834738` | `vehicles/aircraft/heavy-air-superiority-fighter` |
| `Meshy_AI_Heavy_Battle_Rifle_762_Lowpoly_20261210_texture_eb2e4931` | `weapons/rifles/battle-rifle-762` |
| `Meshy_AI_Heavy_Support_Machine_Gun_20261210_texture_3597f5f1` | `weapons/machine-guns/heavy-support-machine-gun` |
| `Meshy_AI_Heavy_Tactical_Bomber_Aircraft_20261116_texture_735d4e0a` | `vehicles/aircraft/heavy-tactical-bomber` |
| `Meshy_AI_Industrial_roadside_military_checkpoint_20261116_texture_f508f2f4` | `structures/defenses/roadside-checkpoint` |
| `Meshy_AI_Javelin_Guided_Missile_Launcher_20261210_texture_05decd4f` | `weapons/launchers/javelin-missile-launcher` |
| `Meshy_AI_MLRS_Rocket_Launcher_Vehicle_20261116_texture_b6435d50` | `vehicles/artillery/mlrs-rocket-launcher` |
| `Meshy_AI_Manpads_Missile_Launcher_Lowpoly_20261210_texture_3af9951d` | `weapons/launchers/manpads-missile-launcher` |
| `Meshy_AI_Military_Combat_Bipedal_Mecha_20261116_texture_67d1f185` | `vehicles/mecha/bipedal-combat-mecha` |
| `Meshy_AI_Military_Service_Pistol_20261210_texture_0ffe72a3` | `weapons/pistols/military-service-pistol` |
| `Meshy_AI_Mobile_Mortar_Carrier_20261116_texture_533439c0` | `vehicles/artillery/mobile-mortar-carrier` |
| `Meshy_AI_Modern_Self_Propelled_Howitzer_20261116_texture_7984221f` | `vehicles/artillery/self-propelled-howitzer` |
| `Meshy_AI_Modern_Tactical_Rifle_AK12_Lowpoly_20261210_texture_42374eb5` | `weapons/rifles/ak12-tactical-rifle` |
| `Meshy_AI_Modular_Ammo_Logistics_Station_20261210_texture_69291eb1` | `structures/logistics/ammo-logistics-station` |
| `Meshy_AI_Modular_concrete_military_barricade_20261116_texture_2d98c2a2` | `structures/defenses/concrete-barricade` |
| `Meshy_AI_Original_autonomous_ground_reconnaissanc_20261116_texture_2298ad64` | `vehicles/drones/ground-recon-ugv` |
| `Meshy_AI_Original_near_future_armored_field_20261116_texture_147dbddb` | `vehicles/ground/armored-field-ambulance` |
| `Meshy_AI_Original_small_quad_rotor_reconnaissance_20261116_texture_9c1d3fb3` | `vehicles/drones/quadrotor-recon-drone` |
| `Meshy_AI_Realistic_Sniper_Rifle_Lowpoly_20261210_texture_93120a78` | `weapons/sniper-rifles/sniper-rifle` |
| `Meshy_AI_Recovery_Repair_Military_Vehicle_20261210_texture_eca1268e` | `vehicles/ground/recovery-repair-vehicle` |
| `Meshy_AI_Su_57_Felon_Fighter_Lowpoly_20261210_texture_f4227657` | `vehicles/aircraft/su57-felon-fighter` |
| `Meshy_AI_Tactical_Assault_Rifle_20261210_texture_faf2a3a6` | `weapons/rifles/tactical-assault-rifle` |
| `Meshy_AI_Tactical_Rotary_Grenade_Launcher_Lowpoly_20261210_texture_2ce80556` | `weapons/launchers/rotary-grenade-launcher` |
| `Meshy_AI_atgm_reinforced_tripod_launcher_lowpoly_20261210_texture_4d8e87ee` | `weapons/launchers/atgm-reinforced-tripod-launcher` |
| `Meshy_AI_heavy_50cal_tripod_mg_lowpoly_20261210_texture_6073d4aa` | `weapons/machine-guns/heavy-50cal-tripod-mg` |
| `Meshy_AI_infantry_mortar_81mm_lowpoly_20261210_texture_4f3408f7` | `weapons/mortars/infantry-mortar-81mm` |
| `Meshy_AI_lowpoly_automated_ciws_turret_20261210_texture_71d0d61e` | `structures/defenses/ciws-turret` |
| `Meshy_AI_lowpoly_military_barracks_structure_20261210_texture_533e3346` | `structures/bases/military-barracks` |
| `Meshy_AI_lowpoly_military_fuel_refinery_20261210_texture_8684eccc` | `structures/bases/fuel-refinery` |
| `Meshy_AI_lowpoly_military_prison_facility_20261210_texture_5ba7aa1f` | `structures/bases/military-prison-facility` |
| `Meshy_AI_lowpoly_military_supply_depot_20261210_texture_fcaf04f3` | `structures/logistics/supply-depot` |
| `Meshy_AI_lowpoly_strategic_heavy_cargo_plane_20261211_texture_bf1f5645` | `vehicles/aircraft/strategic-heavy-cargo-plane` |
| `Meshy_AI_lowpoly_tactical_depot_hangar_20261210_texture_177e8ed0` | `structures/bases/tactical-depot-hangar` |
| `Meshy_AI_lowpoly_tactical_hq_bunker_20261210_texture_c6f6ebf1` | `structures/bases/tactical-hq-bunker` |
| `Meshy_AI_lowpoly_tactical_transport_aircraft_20261211_texture_7a50751e` | `vehicles/aircraft/tactical-transport-aircraft` |
| `Meshy_AI_realistic_rebel_insurgent_tpose_20261210_texture_60f4cc09` | `characters/factions/rebel-insurgent` |
| `a4b072cd-1be8-4861-ab12-dfa39d05ce82.glb` | `structures/bases/helipad-outpost/helipad-outpost.glb` |
| `aa54f7f3-8e8e-4863-8ae7-7ef819158aba.glb` | `characters/generic/soldier-olive-backpack/soldier-olive-backpack_rigged.glb` |
| `c46c9860-2112-41d5-ac2d-4bd8107fd8fb.glb` | `characters/generic/soldier-multicam-kneepads/soldier-multicam-kneepads.glb` |
| `characters/Meshy_AI_Chinese_PLA_Soldier_T_Pose_20261210_texture_2547e116` | `characters/nations/china-pla-soldier` |
| `characters/Meshy_AI_DRC_Soldier_T_Pose_20261210_texture_539becd7` | `characters/nations/drc-soldier` |
| `characters/Meshy_AI_French_Soldier_T_Pose_20261210_texture_f222a508` | `characters/nations/france-soldier` |
| `characters/Meshy_AI_German_Soldier_T_Pose_20261210_texture_e97fce47` | `characters/nations/germany-soldier` |
| `characters/Meshy_AI_Iranian_Soldier_T_Pose_20261210_texture_fa2de9ed` | `characters/nations/iran-soldier` |
| `characters/Meshy_AI_Iraqi_Soldier_T_Pose_20261210_texture_477c0c4a` | `characters/nations/iraq-soldier` |
| `characters/Meshy_AI_Israeli_Soldier_T_Pose_20261210_texture_b8db3fb7` | `characters/nations/israel-soldier` |
| `characters/Meshy_AI_Japanese_JSDF_Soldier_T_Pose_20261210_texture_71b29729` | `characters/nations/japan-jsdf-soldier` |
| `characters/Meshy_AI_Russian_Rifleman_T_Pose_Soldier_20261210_texture_34bdf215` | `characters/nations/russia-rifleman` |
| `characters/Meshy_AI_US_Army_Soldier_T_Pose_20261210_texture_59c63ddc` | `characters/nations/usa-army-soldier` |
| `characters/Meshy_AI_US_Soldier_T_Pose_20261210_texture_1ee63ba1` | `characters/nations/usa-soldier` |
| `characters/Meshy_AI_Ukrainian_Soldier_T_Pose_20261210_texture_b9f0f4b2` | `characters/nations/ukraine-soldier` |
| `characters/Meshy_AI_Vehicle_Crew_Driver_Pilot_Soldier_20261116_texture_ff903814` | `characters/factions/vehicle-crew` |
| `characters/Meshy_AI_hostile_enemy_commando_soldier_t_pose_20261210_texture_0c339606` | `characters/factions/hostile-commando` |
| `characters/Meshy_AI_pmc_mercenary_soldier_t_pose_20261210_texture_6ba1e038` | `characters/factions/pmc-mercenary` |
| `d12760ea-7368-4e50-9bfc-3f77791dbf3d.glb` | `characters/generic/sniper-ghillie/sniper-ghillie.glb` |
| `d1c01d7f-ee0e-496e-a24e-30257d6a7808.glb` | `structures/bases/radar-station/radar-station.glb` |
| `da44c00c-812e-409d-b6ca-d0d52b2acead.glb` | `characters/generic/soldier-light-uniform/soldier-light-uniform_rigged.glb` |
| `e8abba23-f745-448a-993b-0d354dd9f4e7.glb` | `structures/bases/communications-hq/communications-hq.glb` |
| `eae7debc-2d07-4ddc-a063-aaf5eb6be376.glb` | `characters/generic/insurgent-masked/insurgent-masked_rigged.glb` |
| `f7420902-f2ed-4342-88be-483bf35a473f.glb` | `characters/generic/soldier-olive-heavy-vest/soldier-olive-heavy-vest_rigged.glb` |
| `fd371636-a492-484a-9d3b-341fb9a97bf4.glb` | `characters/generic/pilot-flight-suit/pilot-flight-suit.glb` |
| `vehicles/Meshy_AI_Light_Recon_4x4_Vehicle_20261204_texture_205fc262` | `vehicles/ground/light-recon-4x4` |
| `vehicles/Meshy_AI_Light_Tactical_4x4_Vehicle_20261116_texture_b9960c6d` | `vehicles/ground/light-tactical-4x4` |
| `vehicles/Meshy_AI_M2_Bradley_IFV_Lowpoly_20261210_texture_98541f28` | `vehicles/ground/m2-bradley-ifv` |
| `vehicles/Meshy_AI_Military_Supply_Cargo_Truck_20261116_texture_16098c09` | `vehicles/ground/supply-cargo-truck` |
| `vehicles/Meshy_AI_Mobile_SAM_Launcher_Vehicle_20261116_texture_7aa78f1a` | `vehicles/artillery/mobile-sam-launcher` |
| `vehicles/Meshy_AI_Modern_8x8_Wheeled_APC_Lowpoly_20261210_texture_0b934155` | `vehicles/ground/apc-8x8-wheeled` |
| `vehicles/Meshy_AI_Modern_Aircraft_Carrier_Lowpoly_20261210_texture_64e6a210` | `vehicles/naval/aircraft-carrier` |
| `vehicles/Meshy_AI_Modern_Attack_Helicopter_20261116_texture_6b7960a3` | `vehicles/helicopters/attack-helicopter` |
| `vehicles/Meshy_AI_Modern_Battle_Tank_20261116_texture_3cb5605b` | `vehicles/ground/main-battle-tank` |
| `vehicles/Meshy_AI_Modern_Fighter_Jet_20261116_texture_644b1e91` | `vehicles/aircraft/modern-fighter-jet` |
| `vehicles/Meshy_AI_Modern_IFV_Vehicle_20261116_texture_fdcaef31` | `vehicles/ground/modern-ifv` |
| `vehicles/Meshy_AI_Transport_Helicopter_20261116_texture_f843b2ae` | `vehicles/helicopters/transport-helicopter` |

## Miniatures

Chaque modèle a une miniature de 192 × 192 pixels, rendue à partir de son GLB et de ses textures par le renderer du moteur, modèle entier cadré automatiquement (personnages en pose de repos). Elles sont regroupées dans `previews/atlas-0.webp` et `previews/atlas-1.webp` (WebP sans perte, index `previews/atlas.json`) et référencées par `thumbnailUrl` dans `js/assets/warlike-realistic-assets.js`. Le système d'atlas commun (`js/assets/thumbnail-atlas.js`) les découpe à l'affichage : la bibliothèque n'a plus à charger un modèle pour montrer sa vignette.

Après l'ajout ou le remplacement d'un modèle :

```
node scripts/assets/render-free-model-thumbnails.cjs --collection=warlike-realistic-assets   # ajoute --force pour tout refaire
python3 scripts/assets/build-thumbnail-atlases.py --pack warlike/realistic-assets
npm run build:runtime
```

Le rendu demande Playwright et Chromium (`WARLIKE_CHROMIUM_EXECUTABLE` pour un binaire précis) ; compter environ 30 s par modèle en rendu logiciel.
