# WarLike Originals · Horreur (HOR.01)

Dix humanoïdes d'horreur originaux et trente-six sons synthétisés. Lot isolé : aucun registre commun, aucune interface et aucun
modèle existant n'est modifié. Le `zombie` historique des personnages reste tel quel (identifiant, GLB, SHA-256).

État : **brouillon, non vérifié en navigateur, non certifié**. Les sons n'ont été contrôlés que par mesure (niveau, durée,
format) : ils n'ont pas été écoutés.

## Modèles

`assets/free/warlike/horror/<id>.glb` — identifiant de catalogue `warlike-horror-<id>`.

| id | nom | silhouette |
|---|---|---|
| zombie-walker | Mort-vivant errant | chemise déchirée, côtes à nu, avant-bras rongé |
| zombie-nurse | Infirmière contaminée | blouse tachée, coiffe, plaie au cou |
| zombie-worker | Ouvrier contaminé | gilet de chantier, casque fendu |
| zombie-soldier | Soldat contaminé | treillis, gilet, casque, jambe rongée |
| zombie-police | Agent contaminé | uniforme, ceinturon, casquette |
| ghoul | Goule | corps gris, griffes, épines dorsales |
| cultist | Adepte | tunique à capuche, masque d'os, poignard |
| butcher | Boucher | tablier de cuir, gants, hachoir |
| scarecrow | Épouvantail | tête en toile, chapeau, paille (sans visage animé) |
| burned-one | Calciné | peau carbonisée, fissures de braise |

- Squelette, skin, sockets et conventions des personnages WarLike (os `mixamorig:*`, T-pose, face +Z, origine au sol).
- 3 100 à 4 900 triangles ; matériaux unis recolorables ; un nœud de maillage par vêtement (Body, Top, Bottom, Shoes, Gloves, Hat, Gear, Tool).
- Clips des personnages (Idle, Walk, Run, Attack, Death…) plus quatre clips propres : `Shamble` (boucle), `Lunge`, `Scream`, `Feed` (boucle).
  Aucun clip ne déplace la racine. Les expressions `Face_*` sont présentes sauf sur l'épouvantail.
- Un seul état visuel : les blessures font partie du modèle. Pas de LOD séparé.
- Les braises du Calciné sont des matériaux de couleur vive, sans émission (le format des personnages n'en a pas).

## Sons

`assets/free/warlike/horror/audio/<nom>.ogg` (mono, 44,1 kHz, Vorbis), registre `assets/free/warlike/horror/audio.json` au format
des autres registres audio, avec en plus `kind`, `loop`, `duration`, `bytes`. Tout est synthétisé par
`scripts/assets/build-warlike-horror-sounds.py` (aucun échantillon, aucun enregistrement), de façon déterministe.

- Voix (13) : râles, grognements, cris, souffles, chuchotement, agonie.
- Attaques (4), pas (6), bruitages (4), ambiances en boucle (6), accents de tension (3).

Chaque modèle porte un champ `voice` : la liste des identifiants de sons par événement (`idle`, `alert`, `attack`, `hurt`,
`death`, `step`). Les assets ne jouent rien eux-mêmes : c'est le jeu qui décide quand déclencher un son.

## Reconstruction

    python3 scripts/assets/build-warlike-horror-sounds.py
    node scripts/assets/build-warlike-horror.mjs
    python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/horror
    node --test tests/warlike-horror.test.mjs

## Dépendances exactes

- Base : `main` 2b7c6f18. Lit sans les modifier `scripts/assets/warlike-characters/{builder,mesh,animations,face,gltf}.mjs`.
- Fichiers ajoutés uniquement : `scripts/assets/warlike-characters/horror.mjs`, `scripts/assets/build-warlike-horror.mjs`,
  `scripts/assets/build-warlike-horror-sounds.py`, `js/assets/warlike-horror.pending.js`, `assets/free/warlike/horror/**`,
  `tests/warlike-horror.test.mjs`, ce document.
- `js/assets/warlike-horror.pending.js` (exports `warlikeHorrorModels3d`, `warlikeHorrorSounds`) n'est branché nulle part. Le suffixe `.pending` le tient hors de la découverte par convention de `scripts/build-warlike-collection-index.mjs` : pour l'intégrer, le renommer en `warlike-horror.js`, lancer `npm run build:runtime` et déclarer le pack. L'intégration
  choisit où le lister. Les manifestes ne sont pas régénérés.
- Budget Pages : 60 fichiers publiés de plus (10 GLB, 36 OGG, 10 aperçus, 2 JSON, 1 module, ce document exclu), environ 6,3 Mo.
