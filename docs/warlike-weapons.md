# WarLike Originals — lot WPN.01 : armes seules

Trente-deux armes fictives autonomes, sans marque ni marquage. Statut : **brouillon, non vérifié en navigateur**.

- Dossier : `assets/free/warlike/weapons/` · identifiants `warlike-weapon-<id>` · catégorie `Weapons`
- Générateur : `scripts/assets/warlike-vehicles/weapons.mjs` (collection `weapons` de `build-warlike-structures.mjs`)
- Métadonnées : `metadata.json`, schéma `warlike.master-models.v1`, sprites à **256 px/m** (32 px/m serait illisible pour une arme)

## Convention de prise en main

Mètres, +Y haut, **bouche du canon vers +Z**, **origine = paume de la main qui tire** (`Socket_Grip`).
Une arme parentée à un socket de main est donc en place sans décalage. Aucun clip ne déplace `Hull`.

Sockets : `Socket_Grip`, `Socket_Muzzle`, `Socket_Support` (main d'appui), `Socket_Eject`, `Socket_Magazine`,
`Socket_Optic`, `Socket_Stock`, et pour les lanceurs `Socket_Backblast`, `Socket_Shoulder`.

## Pièces et clips

| Pièce (nœud) | Clip | Paramètre de l'Animator |
| --- | --- | --- |
| `Bolt` / `Slide` / `Cylinder` + `Trigger` | `Fire` | Trigger `fire`, retour automatique à `Idle` |
| `Magazine` (ou `Cylinder`, `Barrel` basculant) | `Reload` | Trigger `reload` |
| `Pump` | `Pump` | Trigger `pump` |
| `Bipod` | `BipodFold` | Bool `bipodFold` |
| `FeedCover` | `FeedCoverOpen` | Bool `feedCoverOpen` |
| `Sight` (lanceurs) | `SightFold` | Bool `sightFold` |
| `Rocket` | part avec `Fire` | — le jeu masque la roquette et crée le projectile |
| `Pin`, `Lever` (grenades) | `PullPin`, `LeverRelease` | Triggers |
| `Optic` | pièce séparée, masquable | — |

Les clips ne font que bouger les pièces : cadence, recul, munitions et dégâts restent au créateur du jeu.

## Modèles

Armes de poing : pistol-service, pistol-compact, pistol-suppressed, machine-pistol, revolver, revolver-long.
Pistolets-mitrailleurs : smg-compact, smg-tactical.
Fusils : assault-rifle-k, assault-rifle-b, carbine-m, carbine-m-suppressed, battle-rifle, marksman-rifle, sniper-rifle, anti-materiel-rifle.
Fusils à pompe : shotgun-pump, shotgun-tactical.
Mitrailleuses : light-machine-gun, heavy-machine-gun.
Lanceurs : grenade-launcher, grenade-launcher-single, rocket-launcher, launcher-disposable, launcher-guided, launcher-antiair.
Grenades : grenade-frag, grenade-smoke, grenade-flash.
Lames : combat-knife, bayonet, machete.

Chaque arme : GLB maître (300 à 2 800 triangles), `lod1/`, `lod2/`, variante endommagée, aperçu, sprites côté / dessus / iso,
masques de matériaux, Prefab natif, Animator Controller, SHA-256.

Matériaux recolorables : `Paint1` garnitures (crosse, garde-main, poignée), `Paint2` carcasse, `Paint3` chargeur et petites pièces.
Huit finitions : noir, bois, sable, olive, gris, neige, bleu, usé.

## Filtres

Entrées 3D, sprites et `metadata.json` portent : `category` (`Weapons`), `genres` (identifiants du Store : `tactical`,
`battlefield`, `survival`, `horror`), `pack`, `packName`, `taxonomy`, `tags`, `author`, `license`. Les sprites portent en
plus `perspective` (`side`, `top`, `isometric`), `perspectiveLabel`, `dimension` (`2d` ou `2.5d`) et `pixelsPerMetre`.

## Exception de résolution : 256 px/m

Le standard des collections est 32 px = 1 m. À cette échelle un pistolet ferait 6 px : les armes sont donc rendues à
**256 px = 1 m** (`spritePixelsPerMetre` dans `metadata.json`, `pixelsPerMetre` sur chaque sprite).
Échelle d'affichage réelle : pour poser une arme à côté d'un personnage ou d'un véhicule à 32 px/m, afficher le sprite à
**1/8** (12,5 %) ; à 64 px/m, à **1/4**. À taille native, le sprite sert d'icône d'inventaire, de vignette ou de vue rapprochée.

## Ce qui n'est pas fait

- Le fusil **tenu par les soldats** (mesh `Weapon` skinné dans chaque GLB de soldat) n'est pas encore remplacé par ces modèles :
  les soldats vivent sur une autre lignée de branches (`special-units`). Tant que ce n'est pas fait, un jeu peut masquer le
  mesh `Weapon` du soldat et attacher une arme de ce lot au socket de main.
- Aucun rendu navigateur, aucune mesure en jeu, aucune vérification R2/CDN.

## Dépendances exactes de la branche `art-3d-wpn01`

- Base : `airport` (`588d74b`) + `main` fusionné. Ne contient ni VEH.01, ni VEH.02, ni VEH.03, ni la lignée soldats. La branche `art-3d-soldier-weapons` embarque une copie identique de `warlike-vehicles/weapons.mjs`.
- Code requis, déjà dans la base : `warlike-vehicles/kit.mjs`, `armor.mjs`, `build-warlike-vehicles.mjs`,
  `render-warlike-vehicles.py`, `warlike-characters/mesh.mjs`.
- Fichiers communs modifiés (mêmes lignes que les autres lots, conflit d'ajout attendu) : `js/assets/catalog.js`,
  `js/assets/real-models-3d.js`, `js/ui/visual-asset-packs.js`, `scripts/assets/build-warlike-structures.mjs`, `scripts/assets/build-warlike-vehicles.mjs` (déclencheurs `Reload`, `Pump`, `PullPin`, `LeverRelease`), `scripts/assets/render-warlike-vehicles.py` (256 px/m pour les armes).
- Fichiers régénérés : `js/core/player-modules.js`, `runtime-files.json`, et les catalogues `js/assets/warlike-*.js` de la base
  (champ `author` uniformisé, identique sur toutes mes branches).
- Aucun registre refondu, aucune interface du moteur modifiée.

## Trois états visuels

Chaque arme a ses trois états sous **une seule référence maître** (champ `states` de l'entrée de catalogue : `master`,
`damagedLight`, `damaged`) : le fichier maître, `damaged-light/<id>.glb` (impacts, métal marqué, mêmes nœuds, sockets, clips
et peintures recolorables que le maître) et `damaged/<id>.glb` (l'arme endommagée déjà livrée). Aucune carte supplémentaire
pour l'état intermédiaire. `kit.mjs` est la copie identique de celle de `art-3d-damaged-light` ; aucun GLB déjà livré sur
cette branche ne change d'un octet. Pas de sprites ni d'aperçus pour `damaged-light` dans cette passe.
