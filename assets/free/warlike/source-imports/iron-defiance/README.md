# Dépôt de sources — import du 31 décembre 2026

61 FBX et 179 PNG, regroupés par type et nom. Les fichiers d'origine gardent leur nom pour conserver les liens de textures du FBX. Ce dossier est un lot de production, pas un deuxième catalogue de modèles jouables.

Pour Ambroise : utiliser les GLB existants référencés dans `inventory.json` en priorité. Reprendre le squelette et les clips du Tactical Pack après vérification de la compatibilité des os et de la pose de repos ; produire un GLB distinct pour toute variante animée, préserver les IDs et sources existants. Contrôler le pivot au sol, l'orientation, l'échelle, les matériaux, les clips Idle/Walk/Run/Sprint/Crouch/CrouchWalk/Jump/TurnLeft/TurnRight/Interact et les animations de rôle disponibles. Tester en éditeur, Play et export Web. Pour les véhicules, animations séparées selon les composants mobiles ; pour les armes visuelles, points d'attache cohérents et pas d'animation humanoïde sur l'arme. Les quatre créatures d'horreur sont séparées du RTS historique.

- 53 correspondances de taille FBX dans Realistic Assets, empreintes à comparer avant suppression.
- 2 correspondances de rôle et de source dans Tactical Pack.
- 6 sources sans correspondance GLB vérifiée. Elles nécessitent une inspection et éventuellement une conversion.
- Aucun nettoyage destructif ni déclaration de compatibilité animée.

| Nom | Type | Référence GLB (candidate) |
| --- | --- | --- |
| vehicle-crew | characters/factions | realistic-assets/characters/factions/vehicle-crew/vehicle-crew.glb |
| china-pla-soldier | characters/nations | realistic-assets/characters/nations/china-pla-soldier/china-pla-soldier.glb |
| drc-soldier | characters/nations | realistic-assets/characters/nations/drc-soldier/drc-soldier.glb |
| germany-soldier | characters/nations | realistic-assets/characters/nations/germany-soldier/germany-soldier.glb |
| iran-soldier | characters/nations | realistic-assets/characters/nations/iran-soldier/iran-soldier.glb |
| iraq-soldier | characters/nations | realistic-assets/characters/nations/iraq-soldier/iraq-soldier.glb |
| israel-soldier | characters/nations | realistic-assets/characters/nations/israel-soldier/israel-soldier.glb |
| japan-jsdf-soldier | characters/nations | realistic-assets/characters/nations/japan-jsdf-soldier/japan-jsdf-soldier.glb |
| russia-rifleman | characters/nations | realistic-assets/characters/nations/russia-rifleman/russia-rifleman.glb |
| ukraine-soldier | characters/nations | realistic-assets/characters/nations/ukraine-soldier/ukraine-soldier.glb |
| usa-army-soldier | characters/nations | realistic-assets/characters/nations/usa-army-soldier/usa-army-soldier.glb |
| usa-soldier | characters/nations | realistic-assets/characters/nations/usa-soldier/usa-soldier.glb |
| combat-engineer | characters/specialists | tactical-pack/mechanic-combat-engineer-soldier.glb |
| medic | characters/specialists | tactical-pack/medic-soldier.glb |
| shotgun-breacher | characters/specialists | À examiner |
| horror-monster | creatures/horror | À examiner |
| crawler-zombie | creatures/zombies | À examiner |
| mutant-brute-zombie | creatures/zombies | À examiner |
| walker-zombie | creatures/zombies | À examiner |
| ammo-logistics-station | structures/logistics | realistic-assets/structures/logistics/ammo-logistics-station/ammo-logistics-station.glb |
| a10-cas-attack-plane | vehicles/aircraft | realistic-assets/vehicles/aircraft/a10-cas-attack-plane/a10-cas-attack-plane.glb |
| heavy-air-superiority-fighter | vehicles/aircraft | realistic-assets/vehicles/aircraft/heavy-air-superiority-fighter/heavy-air-superiority-fighter.glb |
| heavy-tactical-bomber | vehicles/aircraft | realistic-assets/vehicles/aircraft/heavy-tactical-bomber/heavy-tactical-bomber.glb |
| modern-fighter-jet | vehicles/aircraft | realistic-assets/vehicles/aircraft/modern-fighter-jet/modern-fighter-jet.glb |
| su57-felon-fighter | vehicles/aircraft | realistic-assets/vehicles/aircraft/su57-felon-fighter/su57-felon-fighter.glb |
| mlrs-rocket-launcher | vehicles/artillery | realistic-assets/vehicles/artillery/mlrs-rocket-launcher/mlrs-rocket-launcher.glb |
| mobile-mortar-carrier | vehicles/artillery | realistic-assets/vehicles/artillery/mobile-mortar-carrier/mobile-mortar-carrier.glb |
| mobile-sam-launcher | vehicles/artillery | realistic-assets/vehicles/artillery/mobile-sam-launcher/mobile-sam-launcher.glb |
| self-propelled-howitzer | vehicles/artillery | realistic-assets/vehicles/artillery/self-propelled-howitzer/self-propelled-howitzer.glb |
| combat-drone-uav | vehicles/drones | realistic-assets/vehicles/drones/combat-drone-uav/combat-drone-uav.glb |
| apc-8x8-wheeled | vehicles/ground | realistic-assets/vehicles/ground/apc-8x8-wheeled/apc-8x8-wheeled.glb |
| centauro-tank-destroyer | vehicles/ground | realistic-assets/vehicles/ground/centauro-tank-destroyer/centauro-tank-destroyer.glb |
| fuel-tanker-truck | vehicles/ground | realistic-assets/vehicles/ground/fuel-tanker-truck/fuel-tanker-truck.glb |
| light-recon-4x4 | vehicles/ground | realistic-assets/vehicles/ground/light-recon-4x4/light-recon-4x4.glb |
| light-tactical-4x4 | vehicles/ground | realistic-assets/vehicles/ground/light-tactical-4x4/light-tactical-4x4.glb |
| m2-bradley-ifv | vehicles/ground | realistic-assets/vehicles/ground/m2-bradley-ifv/m2-bradley-ifv.glb |
| main-battle-tank | vehicles/ground | realistic-assets/vehicles/ground/main-battle-tank/main-battle-tank.glb |
| modern-ifv | vehicles/ground | realistic-assets/vehicles/ground/modern-ifv/modern-ifv.glb |
| supply-cargo-truck | vehicles/ground | realistic-assets/vehicles/ground/supply-cargo-truck/supply-cargo-truck.glb |
| attack-helicopter | vehicles/helicopters | realistic-assets/vehicles/helicopters/attack-helicopter/attack-helicopter.glb |
| transport-helicopter | vehicles/helicopters | realistic-assets/vehicles/helicopters/transport-helicopter/transport-helicopter.glb |
| heavy-military-logistics | vehicles/logistics | À examiner |
| bipedal-combat-mecha | vehicles/mecha | realistic-assets/vehicles/mecha/bipedal-combat-mecha/bipedal-combat-mecha.glb |
| at4-rocket-launcher | weapons/launchers | realistic-assets/weapons/launchers/at4-rocket-launcher/at4-rocket-launcher.glb |
| atgm-reinforced-tripod-launcher | weapons/launchers | realistic-assets/weapons/launchers/atgm-reinforced-tripod-launcher/atgm-reinforced-tripod-launcher.glb |
| javelin-missile-launcher | weapons/launchers | realistic-assets/weapons/launchers/javelin-missile-launcher/javelin-missile-launcher.glb |
| manpads-missile-launcher | weapons/launchers | realistic-assets/weapons/launchers/manpads-missile-launcher/manpads-missile-launcher.glb |
| rotary-grenade-launcher | weapons/launchers | realistic-assets/weapons/launchers/rotary-grenade-launcher/rotary-grenade-launcher.glb |
| drum-squad-machine-gun | weapons/machine-guns | realistic-assets/weapons/machine-guns/drum-squad-machine-gun/drum-squad-machine-gun.glb |
| heavy-50cal-tripod-mg | weapons/machine-guns | realistic-assets/weapons/machine-guns/heavy-50cal-tripod-mg/heavy-50cal-tripod-mg.glb |
| heavy-support-machine-gun | weapons/machine-guns | realistic-assets/weapons/machine-guns/heavy-support-machine-gun/heavy-support-machine-gun.glb |
| infantry-mortar-81mm | weapons/mortars | realistic-assets/weapons/mortars/infantry-mortar-81mm/infantry-mortar-81mm.glb |
| military-service-pistol | weapons/pistols | realistic-assets/weapons/pistols/military-service-pistol/military-service-pistol.glb |
| ak12-tactical-rifle | weapons/rifles | realistic-assets/weapons/rifles/ak12-tactical-rifle/ak12-tactical-rifle.glb |
| battle-rifle-762 | weapons/rifles | realistic-assets/weapons/rifles/battle-rifle-762/battle-rifle-762.glb |
| bullpup-assault-rifle | weapons/rifles | realistic-assets/weapons/rifles/bullpup-assault-rifle/bullpup-assault-rifle.glb |
| cqb-compact-carbine | weapons/rifles | realistic-assets/weapons/rifles/cqb-compact-carbine/cqb-compact-carbine.glb |
| tactical-assault-rifle | weapons/rifles | realistic-assets/weapons/rifles/tactical-assault-rifle/tactical-assault-rifle.glb |
| compact-smg-pdw | weapons/smgs | realistic-assets/weapons/smgs/compact-smg-pdw/compact-smg-pdw.glb |
| anti-materiel-rifle-50cal | weapons/sniper-rifles | realistic-assets/weapons/sniper-rifles/anti-materiel-rifle-50cal/anti-materiel-rifle-50cal.glb |
| sniper-rifle | weapons/sniper-rifles | realistic-assets/weapons/sniper-rifles/sniper-rifle/sniper-rifle.glb |
