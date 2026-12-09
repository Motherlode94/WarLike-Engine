# WAR MILITARY COLLECTION · Inventaire de départ

Inventaire des ressources militaires 3D déjà présentes, comparé aux 120 types d'unités et aux 26 infrastructures demandés. Il sert de base aux lots de production : rien n'est régénéré, rien n'est supprimé, seuls les éléments incomplets ou manquants seront produits.

Relevé fait sur `main` (commit `edf68aa`) en lisant les fichiers GLB eux-mêmes (nœuds, triangles, matériaux, armatures, clips), pas seulement les manifestes.

## Périmètre

| Source | Contenu militaire | Pris en compte |
|---|---|---|
| `assets/free/warlike/military/` | 133 soldats (7 armées × 16 rôles, plus 21 fusiliers en tenue désert, urbaine, hiver, forêt), 7 armes | Oui : c'est le style de référence |
| `assets/free/warlike/originals-kit2/` | 17 véhicules et 17 bâtiments ou accessoires à usage militaire | Oui, comme base à compléter |
| `assets/free/warlike/tactical-pack/` | 13 modèles générés avec Meshy | **Non.** Conservés tels quels, mais ignorés ici : leur style diffère de la collection et les mélanger casserait la cohérence visuelle |
| Kenney, Quaternius, KayKit | chars, tourelles, méchas, navires de tiers | Non : conservés, mais d'un autre style et d'une autre licence |
| WarLike Asset Stores | sprites 2D `warlike-originals-2d/military` (399 fichiers), véhicules vus de dessus | Référence pour les déclinaisons 2D ; pas de modèle 3D militaire supplémentaire |
| WarLike Library | sprites Kenney de chars et de soldats | Non (tiers, 2D) |

## Ce que contiennent réellement les modèles existants

**Soldats** (`warlike-military`) : armature humanoïde aux noms Mixamo, 56 nœuds, environ 6 700 triangles, 25 clips (Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Attack, Aim, Carry, Interact, Death, Climb, Sling, Unsling et dix expressions `Face_*`), 30 à 40 matériaux nommés et recolorables, arme sur son propre os, lâchée à la mort. Sept armées fictives correspondent aux sept factions demandées :

| Faction | Armée | Identifiant |
|---|---|---|
| RDC | Garde de Fluvia | `fluvia` |
| France | Brigade Hexa | `hexa` |
| États-Unis | Coalition Atlas | `coalition` |
| Russie | Front Boréal | `boreal` |
| Chine | Armée du Jade | `jade` |
| Ukraine | Garde des Steppes | `steppe` |
| Japon | Force Akatsu | `akatsu` |

Il leur manque : LOD 1 et LOD 2, collider recommandé dans le catalogue.

**Véhicules et bâtiments** (`originals-kit2`) : un seul nœud par fichier, sans armature ni clip, 36 à 1 660 triangles, 2 à 9 matériaux. Les roues, chenilles, tourelles et rotors ne sont pas des pièces séparées ; il n'y a ni LOD, ni variante endommagée, ni collider, ni palette de faction. Ils sont donc classés **incomplets** au regard des exigences, et restent en place sous leurs identifiants actuels.

| Fichier kit2 | Triangles | Matériaux |
|---|---|---|
| `tank` | 1 660 | 6 |
| `apc` | 1 000 | 6 |
| `armored-car` | 532 | 6 |
| `artillery-gun` | 352 | 4 |
| `rocket-launcher` | 968 | 6 |
| `attack-helicopter` | 960 | 6 |
| `helicopter` | 648 | 6 |
| `fighter-jet` | 564 | 7 |
| `military-truck` | 864 | 7 |
| `fuel-tanker` | 960 | 7 |
| `scout-jeep` | 660 | 7 |
| `patrol-4x4` | 628 | 6 |
| `ambulance` | 600 | 9 |
| `motorbike` | 514 | 6 |
| `quad-bike` | 588 | 7 |
| `patrol-boat` | 248 | 5 |
| `speedboat` | 180 | 6 |
| `barracks` | 112 | 5 |
| `command-center` | 136 | 6 |
| `field-bunker` | 372 | 4 |
| `watchtower` | 268 | 4 |
| `sandbag-wall` | 1 152 | 2 |
| `concrete-barrier`, `cover-wall`, `barbed-wire-fence` | 36 à 196 | 2 à 3 |
| `health-station`, `resource-depot`, `radio-antenna`, `checkpoint-flag` | 40 à 72 | 3 à 4 |

## Classement

**Existant** : conforme au style, armature et clips réels. **Incomplet** : un modèle existe mais il lui manque des pièces indépendantes, des LOD, une variante endommagée ou l'équipement propre au rôle. **Manquant** : rien dans le style de la collection.

| Catégorie | Demandés | Existants | Incomplets | Manquants |
|---|---|---|---|---|
| 01 Infanterie | 20 | 12 | 2 | 6 |
| 02 Chars et blindés | 14 | 0 | 3 | 11 |
| 03 Véhicules terrestres | 12 | 12 (lot MIL.03, `warlike-military-land`) | 0 | 0 |
| 04 Artillerie | 8 | 0 | 2 | 6 |
| 05 Défense antiaérienne et surveillance | 8 | 0 | 0 | 8 |
| 06 Hélicoptères | 8 | 0 | 2 | 6 |
| 07 Avions militaires | 10 | 0 | 1 | 9 |
| 08 Drones aériens | 12 | 0 | 0 | 12 |
| 09 Robots terrestres | 8 | 0 | 0 | 8 |
| 10 Forces navales | 12 | 0 | 2 | 10 |
| 11 Unités futuristes | 8 | 0 | 0 | 8 |
| **Unités** | **120** | **12** | **19** | **89** |
| 12 Infrastructures | 26 | 0 | 10 | 16 |

### 01 Infanterie

| Unité | État | Détail |
|---|---|---|
| Recrue | Manquant | à faire comme variante d'équipement (tenue seule, casquette, sans gilet) |
| Fusilier | Existant | `rifleman`, avec tenues désert, urbaine, hiver, forêt |
| Grenadier | Manquant | lance-grenades et cartouchière à produire |
| Mitrailleur léger | Existant | `support` (mitrailleuse légère, sac) |
| Mitrailleur lourd | Incomplet | `heavy` porte la mitrailleuse légère : il manque la mitrailleuse lourde et son trépied |
| Tireur de précision | Existant | `marksman` |
| Éclaireur | Existant | `scout` |
| Soldat antichar | Existant | `antitank` |
| Soldat antiaérien | Existant | `antiair` |
| Opérateur mortier | Manquant | mortier léger porté, plaque de base |
| Médecin militaire | Existant | `medic` |
| Ingénieur militaire | Existant | `engineer` |
| Démineur | Manquant | combinaison lourde, détecteur |
| Opérateur radio | Incomplet | la radio existe (sac de `scout` et d'`antiair`), pas le rôle : combiné, antenne longue |
| Opérateur drone | Manquant | télécommande, lunettes, drone replié sur le sac |
| Officier | Existant | `officer` et `commander` |
| Forces spéciales | Existant | `special` |
| Parachutiste | Manquant | harnais, parachute dorsal et ventral, casque de saut |
| Équipage de blindé | Existant | `crew` |
| Pilote militaire | Existant | `pilot` |

Rôles existants hors liste, conservés : `light` (infanterie légère), `logistics`.

### 02 Chars et blindés

| Unité | État | Détail |
|---|---|---|
| Char de combat principal | Incomplet | kit2 `tank` : un seul bloc, tourelle et chenilles soudées |
| APC à roues | Incomplet | kit2 `apc` : un seul bloc |
| Blindé de reconnaissance | Incomplet | kit2 `armored-car` : un seul bloc |
| Char léger, char moyen, char lourd, chasseur de chars, IFV chenillé, IFV à roues, APC chenillé, blindé amphibie, blindé de commandement, blindé de dépannage, blindé du génie | Manquant | |

### 03 Véhicules terrestres

| Unité | État | Détail |
|---|---|---|
| Jeep militaire | Incomplet | kit2 `scout-jeep` |
| Véhicule tactique léger | Incomplet | kit2 `patrol-4x4` |
| Moto militaire | Incomplet | kit2 `motorbike` (civile) |
| Quad militaire | Incomplet | kit2 `quad-bike` (civil) |
| Camion de transport | Incomplet | kit2 `military-truck` |
| Camion-citerne | Incomplet | kit2 `fuel-tanker` |
| Ambulance militaire | Incomplet | kit2 `ambulance` (civile) |
| Jeep blindée, pickup militaire, MRAP, camion de ravitaillement, camion-atelier | Manquant | |

### 04 Artillerie

| Unité | État | Détail |
|---|---|---|
| Canon tracté | Incomplet | kit2 `artillery-gun` : tube, affût et roues soudés |
| Lance-roquettes multiple | Incomplet | kit2 `rocket-launcher` : panier soudé au châssis |
| Mortier léger, mortier lourd, mortier automoteur, obusier tracté, artillerie automotrice, artillerie sur camion | Manquant | |

### 05 Défense antiaérienne et surveillance

Les huit sont manquants : canon antiaérien fixe, canon antiaérien mobile, blindé antiaérien, systèmes courte, moyenne et longue portée, radar mobile, véhicule de guerre électronique.

### 06 Hélicoptères

| Unité | État | Détail |
|---|---|---|
| Hélicoptère léger | Incomplet | kit2 `helicopter` : rotors soudés |
| Hélicoptère d'attaque | Incomplet | kit2 `attack-helicopter` : rotors soudés |
| Reconnaissance, multirôle, transport, transport lourd, médical, rotors basculants | Manquant | |

### 07 Avions militaires

| Unité | État | Détail |
|---|---|---|
| Chasseur multirôle | Incomplet | kit2 `fighter-jet` : gouvernes et train soudés |
| Chasseur léger, chasseur furtif, intercepteur, attaque au sol, bombardier tactique, bombardier stratégique, transport, surveillance, ravitailleur | Manquant | |

### 08 Drones aériens · 09 Robots terrestres · 11 Unités futuristes

Tout est manquant dans le style de la collection : 12 drones, 8 robots, 8 unités futuristes.

### 10 Forces navales

| Unité | État | Détail |
|---|---|---|
| Patrouilleur | Incomplet | kit2 `patrol-boat` (248 triangles) |
| Vedette rapide | Incomplet | kit2 `speedboat` (civile, 180 triangles) |
| Zodiac, navire de débarquement, corvette, frégate, destroyer, croiseur, porte-avions, sous-marin, drone naval de surface, drone sous-marin | Manquant | |

### 12 Infrastructures

| Infrastructure | État | Détail |
|---|---|---|
| Quartier général | Incomplet | kit2 `command-center` (136 triangles) |
| Caserne | Incomplet | kit2 `barracks` (112 triangles) |
| Centre de communication | Incomplet | kit2 `radio-antenna` : une antenne seule |
| Bunker | Incomplet | kit2 `field-bunker` |
| Tour de garde | Incomplet | kit2 `watchtower` |
| Poste de contrôle | Incomplet | kit2 `checkpoint-flag` : un drapeau seul |
| Hôpital de campagne | Incomplet | kit2 `health-station` (48 triangles) |
| Entrepôt logistique | Incomplet | kit2 `resource-depot` |
| Barricades | Incomplet | kit2 `concrete-barrier`, `cover-wall`, `barbed-wire-fence` : pas de variante endommagée |
| Sacs de sable | Incomplet | kit2 `sandbag-wall` : un seul module droit |
| Poste de commandement, usine de véhicules légers, usine de blindés, atelier de réparation, centre de production de drones, hangar aéronautique, aérodrome, héliport, chantier naval, port militaire, dépôt de munitions, dépôt de carburant, centre radar, fortifications modulaires, tranchées modulaires, pont militaire mobile | Manquant | |

## Règles de production retenues

- Les fichiers kit2 et le pack Meshy gardent leurs identifiants et leurs chemins. Une unité complétée sort sous un nouvel identifiant, dans un nouveau dossier par catégorie (`assets/free/warlike/military-vehicles/…`), avec un renvoi vers l'ancien modèle.
- Une géométrie par unité, sept factions par matériaux : camouflage, teinte et insigne en palettes nommées, modifiables dans l'Inspector (`materialColors`, `materialPalettes`).
- Pièces indépendantes en nœuds séparés et animables : roues, chenilles, tourelle, tube, rotors, portes, rampes, trains d'atterrissage.
- Pour chaque unité : LOD 0, 1 et 2, variante endommagée, collider recommandé, sockets (équipage, armes, charges), vues de face, de profil, de dessus et en isométrie, sprites 2D et 2.5D.
- Matériel fictif : aucune copie d'un modèle réel ou d'un jeu cité en référence.
- Aucun gameplay dans Engine : des modèles, des clips, des données.

## Ordre des lots proposé

1. Infanterie : les 6 rôles manquants, les 2 à compléter, LOD 1 et 2 pour tous les soldats.
2. Chars et blindés (14), sur un châssis modulaire commun.
3. Véhicules terrestres (12).
4. Artillerie (8) et défense antiaérienne (8).
5. Hélicoptères (8).
6. Avions (10).
7. Drones (12) et robots terrestres (8).
8. Forces navales (12).
9. Unités futuristes (8).
10. Infrastructures (26).

## Limite

La certification en conditions réelles (Editor, Play, sauvegarde, Export Web) demande un navigateur, absent de l'environnement de production. Chaque lot sera vérifié par les tests Node qui chargent les GLB avec le code du moteur, et livré en PR brouillon marquée « non vérifié en navigateur » tant que cette certification n'a pas été faite.
