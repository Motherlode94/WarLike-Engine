# WarLike Originals · Pirates et astronautes (ADV.01)

Dix personnages originaux pour deux équipages inventés, sept accessoires tenus en main, un prefab natif par modèle. Lot isolé :
aucun registre commun, aucune interface et aucun modèle existant n'est modifié.

Les pirates ne sont d'aucune nation ni époque précise ; les astronautes ne sont d'aucune agence réelle (ni drapeau, ni logo,
ni écusson de mission). État : **brouillon, non vérifié en navigateur, non certifié**.

`assets/free/warlike/adventurers/<id>.glb` — identifiant de catalogue `warlike-<id>`.

| id | équipage | rôle | tient en main |
|---|---|---|---|
| pirate-captain | pirates | capitaine | sabre d'abordage |
| pirate-gunner | pirates | canonnier | pistolet à silex |
| pirate-bosun | pirates | maître d'équipage | hache d'abordage |
| pirate-lookout | pirates | vigie | longue-vue |
| pirate-navigator | pirates | navigateur | sabre d'abordage |
| astro-commander | astronautes | commandante | balise de relevé |
| astro-engineer | astronautes | ingénieur | foreuse à échantillons |
| astro-scientist | astronautes | scientifique | scanner à main |
| astro-pilot | astronautes | pilote | rien |
| astro-heavy | astronautes | sortie lourde | balise de relevé |

- Squelette, sockets, clips communs et expressions des personnages WarLike (os `mixamorig:*`, T-pose, face +Z, origine au sol).
- 4 100 à 6 300 triangles ; matériaux unis recolorables ; aucune texture, aucune image.
- **Accessoires détachables** : ce que tient la main droite est le nœud de maillage `Held` ; on le masque et on parente un
  autre objet à `Socket_RightHand`. Les sept accessoires existent seuls dans `props/` (origine au socket de la main,
  doigts −X, pouce +Z).
- **Équipements détachables** : un nœud par pièce (`Hat`, `Helmet`, `Visor`, `Eyewear`, `Scarf`, `Coat`, `Vest`, `Belt`, `Sash`,
  `Pack`, `Radio`, `Tools`, `Device`, `Rope`, `Held`). La tête existe sous les casques. Les visières sont opaques.
- **Animations par équipage** (`adventurer-clips.mjs`), mêmes noms, mouvements différents : `Rest` et `Patrol` (boucles),
  `Use`, `Strike`, `Hit`, `Down`. Pirates : déhanchés, démarche de pont, grand coup de taille, tombent à la renverse.
  Astronautes : tenus par le scaphandre et la faible pesanteur, pas bondissants, gestes lents, s'affaissent à genoux.
  Les clips à un coup partent de la première image de `Rest` et y reviennent (sauf `Down`). Aucun clip ne déplace la racine.
- **LOD** : `lod1/`, `lod2/` (mêmes nœuds, sockets et clips). **États** : propre (maître), `states/worn/`, `states/muddy/`,
  `states/burnt/`, au LOD 0. **Variantes** décrites sans fichier supplémentaire : tenues par masquage de nœuds, quatre coloris
  par équipage. **Colliders recommandés** : capsule de déplacement et onze volumes de touche attachés aux os.
- Pas de sons (WarLike Studio). Pas de vaisseau ni de navire dans ce lot : seulement les personnages et leurs accessoires.
- Poids : 67 GLB, environ 37 Mo (états et LOD embarquent tous les clips).

`js/assets/warlike-adventurers.pending.js` exporte `warlikeAdventurerModels3d` (10 personnages, 7 accessoires) et
`warlikeAdventurerPrefabs` (17). Pour intégrer : renommer en `warlike-adventurers.js`, lancer `npm run build:runtime`, déclarer le pack.

## Reconstruction

    node scripts/assets/build-warlike-adventurers.mjs
    python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/adventurers
    node --test tests/warlike-adventurers.test.mjs

Les aperçus des accessoires (`previews/prop-<id>.webp`) sont rendus à part, avec les fonctions du même script.

## Dépendances exactes

- Base : `main` bf239065. Lit sans les modifier `scripts/assets/warlike-characters/*` et `prefab`, `sha` de `build-warlike-vehicles.mjs`.
- Fichiers ajoutés uniquement : `scripts/assets/warlike-characters/adventurers.mjs`, `adventurer-clips.mjs`,
  `scripts/assets/build-warlike-adventurers.mjs`, `js/assets/warlike-adventurers.pending.js`, `assets/free/warlike/adventurers/**`,
  `tests/warlike-adventurers.test.mjs`, ce document.
- Le constructeur reprend les passes de LOD, d'états, de variantes et de colliders de MRC.01 (code dupliqué, branches indépendantes).
