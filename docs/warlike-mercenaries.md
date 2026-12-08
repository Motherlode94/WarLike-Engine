# WarLike Originals · Mercenaires et cellule armée (MRC.01)

Dix combattants originaux pour deux factions inventées, avec un prefab natif par modèle. Lot isolé : aucun registre commun,
aucune interface et aucun modèle existant n'est modifié ; les 231 soldats et leurs métadonnées ne sont pas touchés.

Les deux factions sont fictives : aucun groupe, drapeau, emblème, uniforme ou personne réels n'est repris, et les modèles ne
codent ni origine ni croyance. État : **brouillon, non vérifié en navigateur, non certifié**.

`assets/free/warlike/mercenaries/<id>.glb` — identifiant de catalogue `warlike-<id>`.

| id | faction | rôle | arme |
|---|---|---|---|
| merc-contractor | société militaire privée | opérateur | carabine à viseur |
| merc-gunner | société militaire privée | mitrailleur | mitrailleuse |
| merc-marksman | société militaire privée | tireuse de précision | fusil à lunette |
| merc-breacher | société militaire privée | effraction | fusil à pompe |
| merc-commander | société militaire privée | chef d'équipe | aucune arme longue |
| terrorist-gunman | cellule armée | tireur | fusil à crosse bois |
| terrorist-enforcer | cellule armée | homme de main | mitrailleuse |
| terrorist-lookout | cellule armée | guetteuse | fusil |
| terrorist-technician | cellule armée | technicien | aucune |
| terrorist-leader | cellule armée | meneur | aucune arme longue |

## Convention des soldats conservée

- Squelette, sockets, clips communs et expressions des soldats WarLike (os `mixamorig:*`, T-pose, face +Z, origine au sol) :
  Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Aim, Attack, Carry, Interact, Death, Climb, et Sling / Unsling pour les modèles armés.
- 4 300 à 5 300 triangles ; matériaux unis recolorables ; aucune texture, aucune image.

## Armes détachables

- L'arme longue est skinnée sur l'os `Prop_Weapon` et forme le nœud de maillage `Weapon`, comme chez les soldats : les clips
  communs la portent, la passent dans le dos (`Socket_Sling`) et la lâchent à la mort.
- Pour la remplacer : masquer `Weapon` et parenter une arme à `Socket_Weapon`. Trois sources compatibles :
  - `weapons/<id>.glb` de ce lot (5 armes, origine au socket de la main, canon −X, dessus +Z) ;
  - les armes des soldats `assets/free/warlike/military/weapons/` (même convention, sans décalage) ;
  - les armes **WPN.01** (origine à la paume, bouche +Z, dessus +Y) avec la transformation fixe `wpn01Mount` de `metadata.json`
    (rotation `[0.5, -0.5, -0.5, 0.5]`, translation `[0.003, -0.01, -0.015]`). WPN.01 est sur la branche `art-3d-wpn01` : la
    correspondance est donnée par identifiant et n'a pas pu être essayée avec les fichiers eux-mêmes.

| arme du lot | équivalent soldats | équivalent WPN.01 |
|---|---|---|
| carbine-optic | carbine-m | carbine-m |
| machine-gun | light-machine-gun | light-machine-gun |
| scoped-rifle | marksman-rifle | sniper-rifle |
| pump-shotgun | — | shotgun-pump |
| wood-rifle | assault-rifle-k | assault-rifle-k |

## Animations par faction

Six clips sous les mêmes noms pour les deux factions (`scripts/assets/warlike-characters/mercenary-clips.mjs`) :
`Rest` (repos, boucle), `Patrol` (déplacement, boucle, sur place), `Use` (interaction), `Reload` (rechargement, modèles armés)
ou `Signal` (modèles sans arme longue), `Hit` (douleur), `Down` (mort).

- Société militaire privée : genoux fléchis, arme en joue en marchant, gestes courts, tombe à genoux puis vers l'avant.
- Cellule armée : debout et agitée, arme à la hanche, gestes amples, recharge penchée sur l'arme, projetée sur le dos.
- `Use`, `Reload`, `Signal`, `Hit` partent de la première image de `Rest` et y reviennent ; `Down` en part et reste au sol en
  lâchant l'arme. Aucun clip ne déplace la racine. `behaviour.events` associe les événements de jeu aux clips ; l'asset ne déclenche rien.

## LOD, états, variantes, colliders

- **LOD** : `lod1/` (≈ 55 % des triangles, 18 m) et `lod2/` (≈ 30 %, 45 m), par regroupement de sommets. Même squelette, mêmes
  sockets, mêmes nœuds et mêmes clips : ils se substituent en place. L'arme est conservée entière.
- **États visuels** : propre (le maître), `states/worn/`, `states/muddy/`, `states/burnt/`. Même maillage, mêmes nœuds et mêmes
  clips ; des plages de triangles passent sur des matériaux d'usure, de boue ou de suie. États fournis au LOD 0 seulement.
- **Équipements détachables** : un nœud de maillage par pièce (`Hat`, `Mask`, `Eyewear`, `Scarf`, `Vest`, `Belt`, `Holster`,
  `Radio`, `Pack`, `KneePads`, `Ammo`, `Satchel`, `Mat`, `Binoculars`, `Tools`, `Device`, `Watch`, `Weapon`), avec son emplacement
  et le socket le plus proche dans `equipment`. Le visage existe sous les masques.
- **Variantes** (`variants`, sans fichier supplémentaire) : tenues d'équipement (complet, allégé, visage découvert, sans arme,
  sans équipement) par masquage de nœuds, et quatre coloris par faction par remplacement de matériaux. Ces variantes sont
  décrites, pas rendues : elles n'ont pas d'aperçu.
- **Colliders recommandés** : une capsule de déplacement et onze volumes de touche attachés aux os (tête, poitrine, bassin,
  bras, avant-bras, cuisses, tibias). Aucune physique n'est réglée dans l'asset.
- Les sons sont traités séparément (WarLike Studio).

## Poids

65 GLB, environ 40 Mo (les états et les LOD embarquent tous les clips pour rester interchangeables), 15 aperçus.

`js/assets/warlike-mercenaries.pending.js` exporte `warlikeMercenaryModels3d` (10 personnages, 5 armes) et
`warlikeMercenaryPrefabs` (15). Le suffixe `.pending` le tient hors de la découverte par convention : pour intégrer, renommer
en `warlike-mercenaries.js`, lancer `npm run build:runtime` et déclarer le pack.

## Reconstruction

    node scripts/assets/build-warlike-mercenaries.mjs
    python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/mercenaries
    node --test tests/warlike-mercenaries.test.mjs

## Dépendances exactes

- Base : `main` 2b7c6f18. Lit sans les modifier `scripts/assets/warlike-characters/*` (dont `military-clips.mjs`, `rifle-grip.mjs`) et `prefab`, `sha` de `build-warlike-vehicles.mjs`.
- Fichiers ajoutés uniquement : `scripts/assets/warlike-characters/mercenaries.mjs`, `scripts/assets/warlike-characters/mercenary-clips.mjs`, `scripts/assets/build-warlike-mercenaries.mjs`,
  `js/assets/warlike-mercenaries.pending.js`, `assets/free/warlike/mercenaries/**`, `tests/warlike-mercenaries.test.mjs`, ce document.
- Indépendant de `art-3d-soldier-weapons`, `art-3d-horror01` et `art-3d-ufo01`.
