# WarLike Originals · Correspondance 2D ↔ 3D

Généré par `scripts/assets/build-warlike-correspondence.mjs` — ne pas modifier à la main. Table complète : `assets/free/warlike/correspondence.json`.

Les collections 2D dessinées (identifiants `free-wlo2d-…`, Asset Store) et les collections 3D (ce dépôt) gardent chacune leurs identifiants. **Rien n'est renommé ni supprimé.** Cette table dit quels identifiants désignent le même sujet, et ce qui manque d'un côté ou de l'autre.

Référence 2D : Motherlode94/WarLike-Asset-Stores, assets/free/warlike-originals-2d (commit b76293e1, 2026-12-07). 281 identifiants relevés.

| Collection | Appariés | 3D seulement | 2D seulement |
|---|---|---|---|
| Slime Adventure (slimes, gobelins, squelettes) | 10 | 27 | 0 |
| Militaire | 119 | 112 | 14 |

## Règles de correspondance

**Slimes.** 2D : `free-wlo2d-slime-adventure-slime-<élément>-<stade>`, dix éléments, trois stades (1 bébé, 2 adulte, 3 ancien). 3D : `warlike-creature-<element>-slime`, un modèle par élément, équivalent du **stade 2**.

| Élément 3D | Élément 2D | Modèle 3D | Sprites 2D (stades 2, 1, 3) |
|---|---|---|---|
| fire | feu | `warlike-creature-fire-slime` | `slime-feu-2`, `slime-feu-1`, `slime-feu-3` |
| water | eau | `warlike-creature-water-slime` | `slime-eau-2`, `slime-eau-1`, `slime-eau-3` |
| ice | glace | `warlike-creature-ice-slime` | `slime-glace-2`, `slime-glace-1`, `slime-glace-3` |
| earth | terre | `warlike-creature-earth-slime` | `slime-terre-2`, `slime-terre-1`, `slime-terre-3` |
| lightning | foudre | `warlike-creature-lightning-slime` | `slime-foudre-2`, `slime-foudre-1`, `slime-foudre-3` |
| poison | poison | `warlike-creature-poison-slime` | `slime-poison-2`, `slime-poison-1`, `slime-poison-3` |
| light | lumiere | `warlike-creature-light-slime` | `slime-lumiere-2`, `slime-lumiere-1`, `slime-lumiere-3` |
| dark | ombre | `warlike-creature-dark-slime` | `slime-ombre-2`, `slime-ombre-1`, `slime-ombre-3` |
| wind | vent | `warlike-creature-wind-slime` | `slime-vent-2`, `slime-vent-1`, `slime-vent-3` |
| nature | nature | `warlike-creature-nature-slime` | `slime-nature-2`, `slime-nature-1`, `slime-nature-3` |

Les couleurs de corps des dix slimes élémentaires 3D sont celles de la collection 2D (`ELEMENTS` de `scripts/originals2d/slimes.py`).

Slimes 3D sans équivalent 2D : `slime`, `slimelet`, `metal-slime`, `crystal-slime`, `knight-slime`, `mage-slime`, `giant-slime`, `king-slime`, `dragon-slime`.

Autres familles, en 3D seulement pour l'instant : `goblin-scout`, `goblin-archer`, `goblin-shaman`, `goblin-bomber`, `goblin-brute`, `goblin-chief`, `goblin-scout-base`, `goblin-archer-base`, `goblin-shaman-base`, `goblin-bomber-base`, `goblin-brute-base`, `goblin-chief-base`, `skeleton-warrior`, `skeleton-archer`, `skeleton-mage`, `skeleton-brute`, `skeleton-crawler`, `bone-lord`.

**Militaire.** 2D : `free-wlo2d-military-<pays>-<rôle>`. 3D : `warlike-military-<armée>-<rôle>[-<environnement>]`.

| Armée 3D | Pays 2D | | Rôle 3D | Rôle 2D |
|---|---|---|---|---|
| fluvia | congo | | rifleman | fusilier |
| hexa | france | | heavy | fusilier-lourd |
| coalition | usa | | officer | officier |
| boreal | russie | | commander | commandant |
| jade | chine | | scout | eclaireur |
| steppe | ukraine | | marksman | tireur-elite |
| akatsu | japon | | medic | medecin |
|  |  | | engineer | sapeur |
|  |  | | special | forces-speciales |
|  |  | | crew | tankiste |
|  |  | | pilot | pilote |
|  |  | | antitank | antichar |
|  |  | | antiair | antiaerien |
|  |  | | logistics | logisticien |

- Tenues d'environnement : `…-rifleman-<forest\|desert\|urban\|winter>` ↔ `…-fusilier-<foret\|desert\|urbain\|hiver>`. En 3D, la tenue d'origine de l'armée n'a pas de suffixe.
- 3D sans 2D : infanterie légère (`light`) et soutien (`support`).
- 2D sans 3D : l'opérateur radio (`radio`), et pour chaque armée la tenue d'environnement qui est sa tenue d'origine en 3D.

## Écarts à traiter

- Slimes : les stades 1 et 3 n'existent qu'en 2D ; 9 espèces n'existent qu'en 3D.
- Les sprites « rendus » (`warlike-creature-side-…`, `warlike-creature-iso-…`) sont des vues du modèle 3D ; ils ne remplacent pas les sprites dessinés et animés de la collection 2D.
- Gobelins et squelettes : aucune version 2D dessinée à ce jour. Leur référence commune est `assets/free/warlike/creatures/identity.json` (proportions en mètres, couleurs, équipement, clips).
