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

- Squelette, sockets, clips et expressions des personnages WarLike (os `mixamorig:*`, T-pose, face +Z, origine au sol).
- 4 300 à 5 300 triangles ; matériaux unis recolorables ; un nœud de maillage par vêtement, l'arme dans le nœud `Weapon`.
- Les modèles armés utilisent la prise `rifle` des personnages (mêmes points de crosse, poignée et garde-main) : les clips
  Idle, Walk, Run, Aim, Attack tiennent l'arme. Les trois modèles sans arme longue utilisent les clips à mains libres.
- Armes génériques et fictives, solidaires du modèle (non détachables dans ce lot). Un seul état visuel, pas de LOD séparé.
- Pas de clips propres à chaque faction ni de sons dans ce lot.

`js/assets/warlike-mercenaries.pending.js` exporte `warlikeMercenaryModels3d` et `warlikeMercenaryPrefabs`. Le suffixe
`.pending` le tient hors de la découverte par convention : pour intégrer, renommer en `warlike-mercenaries.js`, lancer
`npm run build:runtime` et déclarer le pack.

## Reconstruction

    node scripts/assets/build-warlike-mercenaries.mjs
    python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/mercenaries
    node --test tests/warlike-mercenaries.test.mjs

## Dépendances exactes

- Base : `main` 2b7c6f18. Lit sans les modifier `scripts/assets/warlike-characters/*` et `prefab`, `sha` de `build-warlike-vehicles.mjs`.
- Fichiers ajoutés uniquement : `scripts/assets/warlike-characters/mercenaries.mjs`, `scripts/assets/build-warlike-mercenaries.mjs`,
  `js/assets/warlike-mercenaries.pending.js`, `assets/free/warlike/mercenaries/**`, `tests/warlike-mercenaries.test.mjs`, ce document.
- Indépendant de `art-3d-soldier-weapons`, `art-3d-horror01` et `art-3d-ufo01`.
