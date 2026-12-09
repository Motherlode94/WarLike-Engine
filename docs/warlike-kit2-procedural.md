# Kit 2 — passerelle procédurale (régression P0)

Les 125 modèles du Kit 2 ont été reconstruits par du code (`scripts/assets/warlike-vehicles/kit2-world.mjs`,
`kit2-civil.mjs` et les recettes des lots véhicules). Leurs GLB portent `asset.extras.warlikeVehicle` et **plus**
`asset.extras.warlikeProcedural` : ils ne se rouvrent donc plus dans **Modèle procédural 3D**. Les anciens modèles, eux,
étaient produits à partir d'une recette `warlike.procedural.v1` et la portaient dans leur fichier.

Ce document est l'étude de faisabilité demandée : schéma, générateurs, passerelle, mesures, limites et extension
nécessaire au moteur. **Aucune ancienne recette n'est recopiée sur une nouvelle géométrie.**

## 1. Le schéma `warlike.procedural.v1`

`js/core/procedural-mesh.js` lit une recette : `params` (valeurs nommées, bornées) et `parts`. Toute valeur numérique peut
être une expression sur les paramètres. Les pièces disponibles sont `box`, `cylinder`, `sphere`, `revolve`, `extrude` et
`repeat`. Chaque pièce accepte `at`, `rotate`, `scale` et `color`. Limites : 256 pièces, 200 000 sommets, 128 segments.

Deux détails décident de la fidélité de la conversion :

- la matrice d'une pièce est `T(at) · R(rotate) · S(scale)`, avec `R = Ry · Rx · Rz` — **exactement** l'ordre de
  `basis()` du kit (`scripts/assets/warlike-characters/mesh.mjs`), donc les rotations se transmettent telles quelles ;
- `scale` agit dans les axes propres de la pièce, **avant** la rotation. C'est ce qui permet de rendre exact
  l'ajustement du Kit 2 (voir plus bas).

## 2. Les générateurs du Kit 2

`buildKit2Vehicle` (`kit2.mjs`) construit le modèle avec les primitives du kit, puis l'ajuste en quatre passes à
l'empreinte du modèle historique. Cet ajustement est **affine et aligné sur les axes** : une échelle et un décalage par
axe. Les primitives réellement employées par les 125 modèles :

| Primitive du kit | Appels | Pièce de recette | Fidélité |
|---|---|---|---|
| `v.box` | 2 512 | `box` | exacte, sauf les chanfreins (le schéma n'a pas de biseau) |
| `v.tube` | 2 147 | `cylinder` | exacte (cône compris) |
| `v.ball` | 159 | `sphere` (`squash`) | exacte sans rotation propre ; la calotte du kit est compensée |
| `v.quad` | 814 | `box` très mince (12 mm) | panneau plat : le schéma n'a ni quad ni triangle |
| `v.prism` | 56 | `extrude` (`shape.points`, chemin en ligne) | exacte |
| `v.frustum` | 17 | `extrude` + `taper` | exacte si `shift` est nul |
| `v.m.hull` | 752 | **`loft`** (extension demandée) | exacte |
| `v.m.tri` isolé | 3 | — | non représentable |

Le traceur est dans `kit2.mjs` (`tap`) : il enregistre les primitives du modèle intact avant l'ajustement, et masque les
appels internes d'un enveloppant (`prism`, `frustum`, `hull`). La conversion est dans
`scripts/assets/warlike-vehicles/procedural-bridge.mjs`.

## 3. Ce que fait la passerelle

- Elle applique l'ajustement du Kit 2 aux coordonnées enregistrées, puis la pose au repos des nœuds (une cuve inclinée,
  une rame rentrée sont décrites là où elles se trouvent vraiment).
- Quand la rotation d'une pièce envoie ses axes sur les axes du monde, l'échelle de l'ajustement est portée par `scale` :
  la conversion est alors **exacte**, y compris pour un cylindre devenu elliptique. Sinon, la passerelle prend la
  rotation et les longueurs les plus proches.
- Trois paramètres (`largeur`, `hauteur`, `profondeur`, en mètres) sont exposés, et chaque longueur est écrite comme une
  expression de ces paramètres : le modèle se déforme vraiment dans l'éditeur.
- Les couleurs viennent des matériaux du kit, résolues au centre de chaque pièce (camouflage compris).

## 4. Mesures sur les 125 modèles

Comparaison entre le modèle réel et le maillage que produit sa recette (le `loft` étant développé par une
implémentation de référence tant que le moteur ne l'a pas) :

- 125 recettes valides, **0 échec** ;
- écart de taille : **108 modèles sous 1 cm**, 11 entre 1 et 5 cm, 6 au-dessus ;
- 228 pièces au plus (limite 256), 1,45 Mo de recettes au total, 88 Ko pour la plus grosse ;
- prototype des cinq modèles représentatifs : camionnette, chaumière, chêne, rocher, tonneau.

| Modèle | Pièces | Taille réelle → recette | Écart | Triangles |
|---|---|---|---|---|
| delivery-van (véhicule) | 109 | 2,11 × 2,45 × 5,83 → identique | < 1 mm | 3 264 → 2 464 |
| cottage (bâtiment) | 18 | 5,80 × 4,60 × 5,00 → identique | < 1 mm | 1 138 → 228 |
| oak-tree (arbre) | 9 | 4,76 × 5,03 × 3,88 → identique | < 1 mm | 404 → 504 |
| boulder (rocher) | 4 | 2,47 × 1,32 × 1,48 → 2,47 × 1,23 × 1,50 | 9 cm en hauteur | 168 → 224 |
| barrel (accessoire) | 7 | 0,76 × 0,90 × 0,76 → identique | < 1 mm | 264 → 264 |

Les écarts restants et leur cause :

| Modèle | Écart | Cause |
|---|---|---|
| rowboat | 84 cm en largeur | la taille **déclarée** est celle des rames sorties ; la recette décrit la pose au repos (anomalie de métadonnée déjà signalée) |
| cement-mixer | 20 cm en hauteur | cuve inclinée (rotation de repos) sous un ajustement non uniforme : la forme exacte est un parallélépipède, que le schéma ne connaît pas |
| boulder, scooter, lean-to-shelter | 7 à 9 cm | ellipsoïdes tournés sous un ajustement non uniforme (corrigible, voir § 6) |
| suv, compact-car, artillery-gun | 5 cm | mêmes causes, plus faibles |

## 5. Extension demandée au moteur (pour ChatGPT)

Une seule pièce manque, et elle suffit aux 13 modèles concernés (752 appels, tous de **six faces de quatre points**) :

```json
{"type":"loft","sections":[[[x,y,z],[x,y,z],…],[…]],"closed":true,"caps":true,"color":"#rrggbb"}
```

- `sections` : au moins deux anneaux du **même nombre** de points (trois au moins), joints dans l'ordre ;
- `closed` (défaut `true`) ferme l'anneau, `caps` (défaut `true`) ferme les deux bouts ;
- chaque coordonnée peut être une expression, comme partout ailleurs ;
- l'implémentation tient en quelques lignes : `rings(b,color,m,sections,closed,caps)` existe déjà dans
  `procedural-mesh.js` et fait exactement cela (c'est ce que `extrude` et `cylinder` utilisent) ;
- limites proposées : 256 sections, 256 points par section, dans le compte global des sommets.

Sans cette pièce, 112 modèles sur 125 sont convertibles dès aujourd'hui ; les 13 autres (camionnette, bus, bétonnière,
camion de pompiers, benne à ordures, tracteur, pelleteuse…) perdraient leur carrosserie.

Extensions **souhaitables mais non bloquantes**, à arbitrer :

1. `bevel` sur `box` : le kit chanfreine ses boîtes ; la recette les rend à arêtes vives.
2. une pièce `quad` ou `polygon` (panneau plat) : évite la boîte de 12 mm d'épaisseur.
3. `shift` sur le dessus d'un `extrude` (sommet décalé) : trois modèles l'utilisent.
4. matériaux : une recette ne porte qu'une couleur, pas le métallique, la rugosité ni l'émission.

## 6. Ce que le schéma ne portera jamais

Une recette décrit **une forme au repos**, pas un modèle complet. Restent donc hors de sa portée, et doivent être
préservés par le GLB lui-même (ce que fait la passerelle : elle ajoute la recette, elle ne remplace rien) :

- les nœuds, donc les **animations** (portes, drapeaux, manivelles, tourelles) et les **sockets** ;
- les **états visuels** (`damaged-light`, `damaged`), qui sont des fichiers à part ;
- les colliders, les LOD, les identifiants et les métadonnées.

Rouvrir un modèle dans l'éditeur et le régénérer donne donc une forme statique : c'était déjà le cas des modèles
historiques du Kit 2, qui n'avaient ni animation ni socket. L'éditeur doit le dire clairement à l'utilisateur.

## 7. Suite

1. Extension `loft` par ChatGPT (ou autorisation de la proposer dans une PR séparée).
2. Correction des ellipsoïdes tournés (décomposition en valeurs singulières : exacte, environ 30 lignes).
3. Génération des 125 recettes, insertion dans les GLB (maîtres et états), mise à jour des SHA-256, des métadonnées et
   des manifestes, puis synchronisation de la boutique.
4. Tests de non-régression : `tests/warlike-kit2-procedural.test.mjs` (prototype) étendu aux 125 modèles.
