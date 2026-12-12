# MESHY.CERT.02 — Audit des orientations et des dimensions (108 modèles)

Date : 13 décembre 2026 · Dépôt : `main` @ `5e4a48c5` · Collection : WarLike Realistic Assets (33 GLB natifs, 75 GLB convertis depuis FBX).
**Audit seul : aucun modèle, texture, identifiant, fiche de catalogue ni fichier du moteur n'a été modifié.** Aucun fichier de la PR #774 n'est touché.

## Méthode

- Chaque GLB est lu directement (géométrie, nœuds, textures intégrées) et rendu en trois vues orthographiques par un script hors moteur : dessus, depuis +Z, depuis +X. Les planches `planche-orientations-1.jpg` à `-4.jpg` montrent les 108 modèles ; `planche-cas-douteux.jpg` agrandit les cas difficiles.
- **L'avant de chaque modèle a été déterminé à l'œil sur ces vues** (visage, canon, nez, bouche de l'arme, porte principale). Chaque ligne porte une confiance : « sûr » ou « probable ». Les modèles « probable » sont à confirmer par le propriétaire avant toute rotation.
- Contrôle croisé automatique : symétrie miroir de la géométrie (un véhicule ou un personnage est symétrique par rapport au plan qui contient son axe avant). Il ne contredit l'étiquette visuelle sur aucun véhicule ni personnage ; il n'est pas fiable sur les armes fines et les bâtiments.
- Dimensions : tailles de placement du catalogue (`placeSize`, 64 px par mètre) converties en mètres, puis réparties en longueur (axe avant), largeur et hauteur.
- Les dimensions de référence sont des **ordres de grandeur** tirés du matériel réel que le nom du modèle évoque. Ce ne sont pas des mesures, et les modèles sont des créations Meshy, pas des répliques.

Convention WarLike de référence (`docs/warlike-*.md`) : mètres, +Y vers le haut, **+Z vers l'avant**, gauche du personnage vers +X, origine au sol au centre.

## Résultats

### 1. Axe haut
Les 108 modèles sont debout sur +Y. Rien à corriger.

### 2. Axe avant

| Avant | Modèles | dont natifs | dont convertis |
|---|---:|---:|---:|
| +Z (conforme) | 63 | 26 | 37 |
| −X | 29 | 1 | 28 |
| +X | 5 | 1 | 4 |
| −Z | 2 | 0 | 2 |
| sans avant identifiable | 9 | 5 | 4 |

- **63 modèles sont conformes** (+Z), dont les 36 personnages : tous font face à +Z.
- **36 modèles ne sont pas conformes** : 29 regardent −X, 5 regardent +X, 2 regardent −Z.
- 9 bâtiments n'ont pas d'avant identifiable (enceintes, tentes, tour, barricade).

**Correction du constat de MESHY.CERT.01.** Les dix modèles signalés comme « tournés de 90° » sont en réalité orientés selon l'axe Z : neuf sont conformes (+Z) et le lanceur AT4 est probablement à l'envers (−Z). Ce sont les autres véhicules et armes, majoritaires, qui pointent selon X. La caméra du harnais regardait depuis +Z : les modèles vus « de profil » étaient les non conformes.

Modèles non conformes, avec le lacet (rotation autour de Y) qui amènerait leur avant sur +Z :

| N° | Modèle | Dossier | Origine | Avant actuel | Confiance | Lacet à appliquer |
|---:|---|---|---|---|---|---:|
| 29 | `autocannon-emplacement` | structures/defenses | natif GLB | −X | sûr | +90° |
| 33 | `atgm-tripod-launcher` | weapons/launchers | natif GLB | +X | probable | -90° |
| 55 | `ciws-turret` | structures/defenses | converti FBX | +X | sûr | -90° |
| 60 | `a10-cas-attack-plane` | vehicles/aircraft | converti FBX | −X | sûr | +90° |
| 61 | `heavy-air-superiority-fighter` | vehicles/aircraft | converti FBX | −X | sûr | +90° |
| 62 | `heavy-tactical-bomber` | vehicles/aircraft | converti FBX | −X | sûr | +90° |
| 63 | `modern-fighter-jet` | vehicles/aircraft | converti FBX | −X | sûr | +90° |
| 67 | `mlrs-rocket-launcher` | vehicles/artillery | converti FBX | −X | probable | +90° |
| 68 | `mobile-mortar-carrier` | vehicles/artillery | converti FBX | −X | probable | +90° |
| 69 | `mobile-sam-launcher` | vehicles/artillery | converti FBX | −X | probable | +90° |
| 70 | `self-propelled-howitzer` | vehicles/artillery | converti FBX | −X | sûr | +90° |
| 71 | `combat-drone-uav` | vehicles/drones | converti FBX | −X | sûr | +90° |
| 72 | `ground-recon-ugv` | vehicles/drones | converti FBX | +X | probable | -90° |
| 74 | `apc-8x8-wheeled` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 75 | `armored-field-ambulance` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 76 | `centauro-tank-destroyer` | vehicles/ground | converti FBX | +X | sûr | -90° |
| 77 | `fuel-tanker-truck` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 79 | `light-tactical-4x4` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 81 | `main-battle-tank` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 82 | `modern-ifv` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 84 | `supply-cargo-truck` | vehicles/ground | converti FBX | −X | sûr | +90° |
| 85 | `attack-helicopter` | vehicles/helicopters | converti FBX | −X | sûr | +90° |
| 86 | `transport-helicopter` | vehicles/helicopters | converti FBX | −X | sûr | +90° |
| 90 | `at4-rocket-launcher` | weapons/launchers | converti FBX | −Z | probable | +180° |
| 92 | `javelin-missile-launcher` | weapons/launchers | converti FBX | −X | probable | +90° |
| 93 | `manpads-missile-launcher` | weapons/launchers | converti FBX | −X | probable | +90° |
| 94 | `rotary-grenade-launcher` | weapons/launchers | converti FBX | −X | sûr | +90° |
| 96 | `heavy-50cal-tripod-mg` | weapons/machine-guns | converti FBX | −Z | sûr | +180° |
| 97 | `heavy-support-machine-gun` | weapons/machine-guns | converti FBX | −X | sûr | +90° |
| 99 | `military-service-pistol` | weapons/pistols | converti FBX | −X | sûr | +90° |
| 100 | `ak12-tactical-rifle` | weapons/rifles | converti FBX | +X | sûr | -90° |
| 101 | `battle-rifle-762` | weapons/rifles | converti FBX | −X | sûr | +90° |
| 102 | `bullpup-assault-rifle` | weapons/rifles | converti FBX | −X | sûr | +90° |
| 103 | `cqb-compact-carbine` | weapons/rifles | converti FBX | −X | sûr | +90° |
| 107 | `anti-materiel-rifle-50cal` | weapons/sniper-rifles | converti FBX | −X | sûr | +90° |
| 108 | `sniper-rifle` | weapons/sniper-rifles | converti FBX | −X | sûr | +90° |

Modèles dont l'avant est seulement « probable » (18), à confirmer : `command-tower` (+Z), `communications-hq` (+Z), `fpv-quadcopter` (+Z), `atgm-tripod-launcher` (+X), `military-barracks` (+Z), `military-prison-facility` (+Z), `supply-depot` (+Z), `mlrs-rocket-launcher` (−X), `mobile-mortar-carrier` (−X), `mobile-sam-launcher` (−X), `ground-recon-ugv` (+X), `quadrotor-recon-drone` (+Z), `aircraft-carrier` (+Z), `at4-rocket-launcher` (−Z), `atgm-reinforced-tripod-launcher` (+Z), `javelin-missile-launcher` (−X), `manpads-missile-launcher` (−X), `infantry-mortar-81mm` (+Z).

Remarques :
- `mlrs-rocket-launcher` : la cabine est côté −X mais le panier de roquettes est levé vers +X, donc vers l'arrière du véhicule.
- `ground-recon-ugv` n'est pas un véhicule à roues : c'est un robot à quatre pattes. Son nom de dossier est trompeur.
- Trois personnages convertis ne sont pas en T-pose : `hostile-commando` et `pmc-mercenary` ont les bras à 45°, `vehicle-crew` a les bras le long du corps. À prendre en compte pour le rigging (MESHY.AN.01).

### 3. Origine et unités des fichiers

| | 33 GLB natifs | 75 GLB convertis | Convention WarLike |
|---|---|---|---|
| Origine | centre géométrique (0,5 × hauteur) | centre géométrique (0,49 à 0,52 × hauteur) | au sol, au centre |
| Plus grand axe du fichier | 1,8 unité (tous) | 0,95 à 1,0 unité (tous) | dimensions réelles en mètres |
| Nœud racine | sans transformation | rotation de +90° sur X | — |

Aucun des 108 fichiers n'est en mètres réels ni n'a son origine au sol. Le moteur recentre et met à l'échelle la géométrie au chargement, donc cela ne se voit pas à l'écran ; la taille réelle n'existe que dans le catalogue (`placeSize`).

### 4. Dimensions physiques

Personnages : les 36 font 1,80 m de haut, casque et chaussures compris. Envergure de 1,53 à 1,89 m pour les 33 personnages en T-pose ; 0,72 à 1,31 m pour les trois qui ne le sont pas (voir plus haut). Cohérent.

Véhicules, aéronefs, navires et armes comparés à leur ordre de grandeur réel (L = longueur sur l'axe avant, l = largeur, H = hauteur ; ratio = modèle / référence) :

| N° | Modèle | L × l × H actuelles (m) | Référence | L × l × H de référence (m) | Ratios L / l / H |
|---:|---|---|---|---|---|
| 31 | `fixed-wing-recon-uav` | 2,61 × 3,00 × 0,79 | drone de reconnaissance à voilure fixe | 1,60 × 3,10 × 0,60 | 1,63 / 0,97 / 1,31 |
| 32 | `fpv-quadcopter` | 0,42 × 0,45 × 0,18 | quadricoptère FPV 5 pouces, hélices comprises | 0,35 × 0,35 × 0,12 | 1,21 / 1,29 / 1,47 |
| 33 | `atgm-tripod-launcher` | 1,30 × 0,89 × 0,95 | lanceur antichar sur trépied | 1,30 × 0,70 × 1,00 | 1,00 / 1,26 / 0,95 |
| 55 | `ciws-turret` | 3,08 × 2,81 × 4,00 | tourelle CIWS type Phalanx | 2,50 × 2,50 × 4,70 | 1,23 / 1,12 / 0,85 |
| 60 | `a10-cas-attack-plane` | 17,02 × 17,50 × 3,94 | A-10 | 16,30 × 17,50 × 4,50 | 1,04 / 1,00 / 0,88 |
| 61 | `heavy-air-superiority-fighter` | 22,00 × 14,38 × 4,49 | chasseur lourd type Su-27 | 21,90 × 14,70 × 5,90 | 1,00 / 0,98 / 0,76 |
| 62 | `heavy-tactical-bomber` | 34,00 × 24,48 × 7,48 | bombardier type Tu-22M, ailes repliées | 42,50 × 23,30 × 11,00 | 0,80 / 1,05 / 0,68 |
| 63 | `modern-fighter-jet` | 15,00 × 10,69 × 3,58 | chasseur type F-35 | 15,70 × 10,70 × 4,40 | 0,96 / 1,00 / 0,81 |
| 64 | `strategic-heavy-cargo-plane` | 75,00 × 73,88 × 28,57 | cargo stratégique type C-5 | 75,30 × 67,90 × 19,80 | 1,00 / 1,09 / 1,44 |
| 65 | `su57-felon-fighter` | 20,00 × 14,70 × 4,46 | Su-57 | 20,10 × 14,10 × 4,60 | 1,00 / 1,04 / 0,97 |
| 66 | `tactical-transport-aircraft` | 37,44 × 40,00 × 14,28 | transport quadriréacteur type C-17 | 53,00 × 51,70 × 16,80 | 0,71 / 0,77 / 0,85 |
| 67 | `mlrs-rocket-launcher` | 7,00 × 3,10 × 4,09 | lance-roquettes chenillé type M270, panier levé | 6,90 × 3,00 × 4,00 | 1,01 / 1,03 / 1,02 |
| 68 | `mobile-mortar-carrier` | 6,50 × 3,28 × 3,99 | porte-mortier chenillé | 5,50 × 2,70 × 3,20 | 1,18 / 1,21 / 1,25 |
| 69 | `mobile-sam-launcher` | 9,00 × 4,63 × 5,80 | lanceur sol-air chenillé type Tor | 7,50 × 3,30 × 5,10 | 1,20 / 1,40 / 1,14 |
| 70 | `self-propelled-howitzer` | 11,00 × 4,25 × 4,62 | obusier automoteur type PzH 2000 | 11,70 × 3,60 × 3,10 | 0,94 / 1,18 / 1,49 |
| 71 | `combat-drone-uav` | 9,19 × 11,00 × 2,42 | drone armé type TB2 | 6,50 × 12,00 × 2,20 | 1,41 / 0,92 / 1,10 |
| 73 | `quadrotor-recon-drone` | 0,60 × 0,60 × 0,31 | quadricoptère de reconnaissance | 0,50 × 0,50 × 0,25 | 1,20 / 1,20 / 1,24 |
| 74 | `apc-8x8-wheeled` | 7,50 × 3,44 × 3,22 | transport 8x8 type Boxer avec tourelleau | 7,90 × 3,00 × 3,20 | 0,95 / 1,15 / 1,01 |
| 75 | `armored-field-ambulance` | 6,00 × 3,09 × 3,71 | ambulance blindée 4x4 | 6,00 × 2,50 × 2,80 | 1,00 / 1,24 / 1,32 |
| 76 | `centauro-tank-destroyer` | 8,50 × 3,23 × 3,10 | Centauro | 8,55 × 3,05 × 2,73 | 0,99 / 1,06 / 1,14 |
| 77 | `fuel-tanker-truck` | 9,00 × 3,00 × 3,75 | camion-citerne militaire | 9,00 × 2,50 × 3,20 | 1,00 / 1,20 / 1,17 |
| 78 | `light-recon-4x4` | 4,50 × 2,15 × 2,95 | 4x4 léger de reconnaissance, arme comprise | 4,60 × 2,20 × 2,60 | 0,98 / 0,98 / 1,14 |
| 79 | `light-tactical-4x4` | 5,00 × 2,29 × 2,91 | 4x4 tactique type HMMWV, tourelle comprise | 4,80 × 2,20 × 2,60 | 1,04 / 1,04 / 1,12 |
| 80 | `m2-bradley-ifv` | 6,50 × 3,44 × 3,46 | M2 Bradley | 6,55 × 3,60 × 2,98 | 0,99 / 0,96 / 1,16 |
| 81 | `main-battle-tank` | 9,50 × 3,34 × 3,63 | char de combat, canon vers l’avant | 9,70 × 3,60 × 3,00 | 0,98 / 0,93 / 1,21 |
| 82 | `modern-ifv` | 7,00 × 3,29 × 3,41 | véhicule de combat d’infanterie chenillé | 7,00 × 3,20 × 3,00 | 1,00 / 1,03 / 1,14 |
| 83 | `recovery-repair-vehicle` | 8,50 × 2,32 × 3,90 | camion de dépannage 8x8 avec grue | 9,50 × 2,50 × 3,60 | 0,89 / 0,93 / 1,08 |
| 84 | `supply-cargo-truck` | 8,00 × 2,81 × 3,14 | camion cargo 6x6 | 7,80 × 2,50 × 3,20 | 1,03 / 1,12 / 0,98 |
| 85 | `attack-helicopter` | 17,00 × 12,32 × 4,62 | hélicoptère d’attaque type AH-64, rotor compris | 17,70 × 14,60 × 3,90 | 0,96 / 0,84 / 1,19 |
| 86 | `transport-helicopter` | 20,00 × 13,82 × 6,97 | hélicoptère de transport type UH-60, rotor compris | 19,80 × 16,40 × 5,10 | 1,01 / 0,84 / 1,37 |
| 88 | `aircraft-carrier` | 330,00 × 100,65 × 96,03 | porte-avions type Nimitz, quille au mât | 333,00 × 76,80 × 74,00 | 0,99 / 1,31 / 1,30 |
| 89 | `guided-missile-destroyer` | 155,00 × 25,57 × 41,08 | destroyer type Arleigh Burke, quille au mât | 155,00 × 20,00 × 42,00 | 1,00 / 1,28 / 0,98 |
| 90 | `at4-rocket-launcher` | 1,00 × 0,14 × 0,38 | AT4 | 1,02 × 0,10 × 0,25 | 0,98 / 1,44 / 1,53 |
| 91 | `atgm-reinforced-tripod-launcher` | 1,30 × 0,76 × 1,00 | lanceur antichar sur trépied | 1,30 × 0,70 × 1,00 | 1,00 / 1,08 / 1,00 |
| 92 | `javelin-missile-launcher` | 1,20 × 0,52 × 0,72 | Javelin | 1,20 × 0,40 × 0,45 | 1,00 / 1,29 / 1,60 |
| 93 | `manpads-missile-launcher` | 1,50 × 0,25 × 0,58 | MANPADS type Stinger | 1,52 × 0,20 × 0,40 | 0,99 / 1,26 / 1,45 |
| 94 | `rotary-grenade-launcher` | 0,80 × 0,17 × 0,30 | lance-grenades rotatif type M32 | 0,81 × 0,15 × 0,30 | 0,99 / 1,10 / 1,01 |
| 95 | `drum-squad-machine-gun` | 1,10 × 0,35 × 0,55 | mitrailleuse légère à tambour | 1,05 × 0,25 × 0,30 | 1,05 / 1,41 / 1,84 |
| 96 | `heavy-50cal-tripod-mg` | 1,70 × 0,86 × 0,77 | mitrailleuse .50 sur trépied type M2 | 1,65 × 0,90 × 0,80 | 1,03 / 0,95 / 0,96 |
| 97 | `heavy-support-machine-gun` | 1,25 × 0,46 × 0,47 | mitrailleuse d’appui type M240 | 1,26 × 0,20 × 0,30 | 0,99 / 2,27 / 1,58 |
| 98 | `infantry-mortar-81mm` | 1,30 × 0,88 × 1,30 | mortier de 81 mm | 1,10 × 0,90 × 1,28 | 1,18 / 0,97 / 1,01 |
| 99 | `military-service-pistol` | 0,39 × 0,06 × 0,31 | pistolet de service | 0,20 × 0,04 × 0,14 | 1,95 / 1,80 / 2,22 |
| 100 | `ak12-tactical-rifle` | 0,94 × 0,10 × 0,35 | AK-12 | 0,94 × 0,07 × 0,30 | 1,00 / 1,37 / 1,16 |
| 101 | `battle-rifle-762` | 1,05 × 0,12 × 0,36 | fusil 7,62 type SCAR-H avec silencieux | 1,10 × 0,07 × 0,30 | 0,95 / 1,79 / 1,20 |
| 102 | `bullpup-assault-rifle` | 0,76 × 0,08 × 0,37 | fusil bullpup | 0,76 × 0,07 × 0,30 | 1,00 / 1,11 / 1,22 |
| 103 | `cqb-compact-carbine` | 0,75 × 0,07 × 0,25 | carabine compacte avec silencieux | 0,78 × 0,07 × 0,25 | 0,96 / 0,93 / 1,00 |
| 104 | `tactical-assault-rifle` | 0,90 × 0,09 × 0,37 | fusil d’assaut type M4 | 0,84 × 0,07 × 0,30 | 1,07 / 1,23 / 1,25 |
| 105 | `combat-tactical-shotgun` | 1,00 × 0,07 × 0,23 | fusil à pompe tactique | 1,00 × 0,06 × 0,20 | 1,00 / 1,13 / 1,16 |
| 106 | `compact-smg-pdw` | 0,55 × 0,07 × 0,35 | pistolet-mitrailleur compact, crosse dépliée | 0,55 × 0,06 × 0,30 | 1,00 / 1,25 / 1,16 |
| 107 | `anti-materiel-rifle-50cal` | 1,45 × 0,25 × 0,40 | fusil antimatériel .50 type M82 | 1,45 × 0,25 × 0,30 | 1,00 / 0,99 / 1,34 |
| 108 | `sniper-rifle` | 1,20 × 0,25 × 0,33 | fusil de précision | 1,20 × 0,08 × 0,25 | 1,00 / 3,07 / 1,32 |

Lecture : la longueur est l'axe sur lequel la taille a été ancrée, donc son ratio est proche de 1 par construction. Les écarts en largeur et en hauteur viennent des proportions propres au modèle Meshy, et des antennes, rotors et armes de toit comptés dans les bornes. Pour les armes, seules les longueurs sont significatives : mes références de largeur et de hauteur y sont trop grossières (lunettes, bipieds, chargeurs).

**Écarts à trancher** (hors armes, ratio hors de 0,75 à 1,3 sur une dimension, ou longueur hors de 0,8 à 1,25) :

| Modèle | Constat | Options sans déformer le modèle |
|---|---|---|
| `tactical-transport-aircraft` | 37 m de long : 29 % plus court qu'un C-17, proche d'un A400M (45 m) | choisir le type visé et ancrer la longueur à 45 ou 53 m |
| `heavy-tactical-bomber` | 34 m : 20 % plus court qu'un Tu-22M, hauteur 0,68 | ancrer à 42 m, ou l'assumer comme bombardier moyen |
| `strategic-heavy-cargo-plane` | hauteur 28,6 m pour 75 m de long (dérive très haute, +44 %) | proportion du modèle ; aucune correction d'échelle ne la règle |
| `mobile-sam-launcher` | 4,6 m de large (+40 %) | réduire l'ancre à 7,5 m ramène la largeur à 3,9 m |
| `self-propelled-howitzer` | hauteur 4,6 m (+49 %), antenne comprise | proportion du modèle |
| `armored-field-ambulance` | 3,1 m de large, 3,7 m de haut (+24 %, +32 %) | réduire l'ancre à 5 m, ou l'assumer comme véhicule lourd |
| `transport-helicopter` | hauteur 7,0 m (+37 %) | proportion du modèle |
| `aircraft-carrier` | 101 m de large, 96 m de haut (+31 %, +30 %) | proportion du modèle ; ancre à 330 m conservée, ou réduite à 250 m pour une largeur réaliste |
| `combat-drone-uav` | 9,2 m de long pour 11 m d'envergure (fuselage long) | proportion du modèle |
| `fixed-wing-recon-uav` (natif) | 2,6 m de long pour 3,0 m d'envergure (fuselage long) | proportion du modèle |
| `fpv-quadcopter` (natif) | 0,18 m de haut (+47 %), antennes comprises | proportion du modèle |
| `military-service-pistol` | 0,39 m, presque deux fois un pistolet réel | revenir à 0,22 m une fois la boîte minimale du renderer corrigée (PR #774) |

Les autres modèles comparés sont dans la fourchette. Les bâtiments n'ont pas de référence : leurs tailles (4 à 40 m) restent des choix de conception, listés dans le fichier CSV.

### 5. Variantes et catalogue

- Les dix paires statique / riggé ont la même hauteur (1,80 m) ; leur largeur diffère de 0,03 à 0,26 m parce que la pose des bras n'est pas la même.
- 108 identifiants uniques, 108 fichiers ; `normalizedSize` du catalogue correspond aux bornes mesurées (test existant).

## Ce que l'harmonisation impliquerait (rien n'est fait)

Mettre un avant sur +Z revient, pour chaque modèle non conforme, à une rotation autour de Y. Trois façons de le faire, à choisir avant toute modification des modèles maîtres :

1. **Rotation du nœud racine dans le GLB.** Ni la géométrie ni les textures ne changent ; l'identifiant et le chemin restent. Mais le fichier change (nouvelle empreinte), `normalizedSize` et `placeSize` échangent leurs axes X et Z au catalogue, et **toute scène déjà enregistrée avec ces modèles les verrait tourner de 90° et changer d'emprise** (règle WL-COMPAT-001). Les 75 convertis ne sont au catalogue que depuis le 12 décembre ; les natifs concernés sont deux (`autocannon-emplacement`, `atgm-tripod-launcher`).
2. **Champ d'orientation au catalogue**, lu par le moteur au placement. Les fichiers ne changent pas, mais c'est une évolution du moteur, hors de mon périmètre.
3. **Ne rien tourner et documenter l'avant de chaque modèle** dans le catalogue, pour que les scripts de jeu en tiennent compte.

La mise au sol de l'origine et la mise en mètres réels sont du même ordre : possibles par le nœud racine, invisibles à l'écran aujourd'hui, mais elles changent chaque fichier.

## Limites de cet audit

- L'avant est un jugement visuel de ma part sur des vues de 300 px ; 18 modèles restent « probable ».
- Les références de dimensions viennent de mes connaissances générales, pas d'une source vérifiée pour ce rapport.
- Rien n'a été vérifié dans le moteur pour cet audit : les vues viennent d'un rendu hors moteur.
- Non commencés : comparaison aux FBX d'origine, glisser-déposer réel, sauvegarde et réouverture, inventaire des personnages riggés (points 2 et 3 du lot).

## Fichiers

- `audit-orientations-dimensions.csv` et `.json` : les 108 lignes complètes.
- `planche-orientations-1.jpg` à `-4.jpg`, `planche-cas-douteux.jpg`.

## Décision du 13 décembre 2026 et métadonnées

Option 2 retenue par le propriétaire : l'orientation est **déclarée au catalogue** et sera lue par le moteur (intégration par ChatGPT, avec préservation des scènes existantes). Les GLB maîtres, textures, pivots, identifiants et chemins ne sont pas modifiés ; les tailles actuelles sont conservées jusqu'à la validation de la PR #774.

Chaque fiche de `js/assets/warlike-realistic-assets.js` porte désormais :

```json
"orientation": {"up": "+Y", "forward": "-X", "status": "confirmed", "yawToForwardZ": 90}
```

- `forward` : avant du modèle dans son propre fichier (`+Z`, `-X`, `+X`, `-Z`), ou `null` pour un modèle neutre.
- `yawToForwardZ` : rotation autour de +Y, en degrés, qui amènerait cet avant sur +Z (0, 90, −90, 180), ou `null`.
- `status` : `confirmed` (81 modèles), `provisional` (18, à confirmer visuellement), `neutral` (9, sans avant identifiable).

Convention de la rotation : pour un lacet θ, x′ = x·cos θ + z·sin θ et z′ = −x·sin θ + z·cos θ. Le moteur ne lit pas encore ce champ : l'ajouter ne change aucun comportement.
