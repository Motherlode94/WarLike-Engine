# Kit 2 — passerelle procédurale (régression P0)

Les 125 modèles du Kit 2 sont reconstruits par du code (`scripts/assets/warlike-vehicles/kit2.mjs` et les recettes des
lots véhicules). Leurs GLB ne portaient plus que `asset.extras.warlikeVehicle` : ils ne se rouvraient donc plus dans
**Modèle procédural 3D**. Les anciens modèles, eux, étaient produits à partir d'une recette `warlike.procedural.v1` et la
portaient dans leur fichier.

**C'est réglé.** Chaque modèle reconstruit porte désormais, à côté de `warlikeVehicle`, une
`asset.extras.warlikeProcedural` marquée `kind: "regeneration-statique"` : une recette qui redessine sa géométrie au
repos, au centimètre près, et que l'éditeur rouvre, modifie et régénère. Le modèle livré, lui, garde ses nœuds, ses
animations, ses sockets, ses colliders et ses états ; la recette n'en produit aucun, et le dit.

Ce document est l'étude demandée : schéma, générateurs, passerelle, mesures, limites et extensions du moteur.
**Aucune ancienne recette n'est recopiée sur une nouvelle géométrie** : chaque recette est tracée sur la géométrie
réelle du modèle reconstruit.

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
| `v.box` | 2 512 | `box` (axes du monde) ou `loft` à quatre anneaux | exacte en place et en taille ; chanfrein rendu dès 2 cm |
| `v.tube` et `v.m.tube` | 2 154 | `cylinder`, ou `loft` de deux anneaux | exacte (cône et section elliptique compris) |
| `v.ball` | 159 | `loft` des anneaux de l'ellipsoïde, ou `sphere` (`squash`) | exacte, calotte plate du kit comprise |
| `v.quad` | 814 | `loft` plat de 4 mm | exacte, trapèzes compris |
| `v.prism` | 56 | `extrude` (`shape.points`, chemin en ligne) | exacte |
| `v.frustum` | 17 | `extrude` + `taper` | exacte si `shift` est nul |
| `v.m.hull` | 752 | `loft` (deux faces opposées) | exacte |
| `v.m.loft` | 4 | `loft` par bande de matériau, faces isolées posées par-dessus | exacte en forme |
| `v.m.tri` isolé | 3 | `loft` plat de 0,4 mm | exacte |

Le traceur est dans `kit2.mjs` (`tap`) : il enregistre les primitives du modèle intact avant l'ajustement, et masque les
appels internes d'un enveloppant (`prism`, `frustum`, `hull`). La conversion est dans
`scripts/assets/warlike-vehicles/procedural-bridge.mjs`.

## 3. Ce que fait la passerelle

- Elle applique l'ajustement du Kit 2 aux coordonnées enregistrées, puis la pose au repos des nœuds (une cuve inclinée,
  une rame sortie sont décrites là où elles se trouvent vraiment).
- Quand la rotation d'une pièce envoie ses axes sur les axes du monde, l'échelle de l'ajustement est portée par `scale` :
  la conversion est alors exacte et la pièce reste une **boîte**, un **cylindre** ou une **sphère**, donc modifiable au
  curseur dans l'éditeur.
- Sinon la pièce est rendue sommet par sommet en `loft` : une boîte tournée sous un ajustement inégal est un
  parallélépipède, pas une boîte, et ses quatre anneaux rendent aussi son chanfrein.
- Les trois paramètres (`largeur`, `hauteur`, `profondeur`, en mètres) portent **toutes** les longueurs, y compris les
  `scale` : doubler un paramètre double exactement la dimension correspondante sur les 125 modèles, sans toucher aux
  deux autres.
- Les couleurs viennent des matériaux du kit, résolues comme le kit les résout (camouflage compris) ; les faces d'un
  empilement d'anneaux qui changent de matériau sont découpées en bandes.
- Le sens d'enroulement des anneaux suit celui du kit : une section retournée éclairerait la pièce à l'envers.

## 4. Mesures sur les 125 modèles

Comparaison entre la géométrie réelle du GLB livré (poses au repos appliquées, sommet par sommet) et le maillage que
produit sa recette, avec le `loft` du moteur (`fix/procedural-loft-kit2`) :

| Écart maximal par axe | Modèles |
|---|---|
| moins de 1 cm | **125** |
| 1 à 5 cm | 0 |
| plus de 5 cm | 0 |

Le pire écart de la collection est de 4 mm (canon tracté). Recettes : 228 pièces au maximum (limite 256), 3,1 Mo de JSON
pour les 125 modèles, soit 19 % du poids des GLB.

Fidélité visuelle : rendus comparés modèle par modèle sous plusieurs angles. Quatre défauts trouvés et corrigés en
cours de route — panneaux de la camionnette rendus par une boîte rectangulaire au lieu du quadrilatère réel, faces
éclairées à l'envers (sens d'enroulement), tyres et carrosseries des deux-roues absentes (appels directs à `v.m.tube` et
`v.m.loft`, qui n'étaient pas tracés), ellipsoïdes tournés approchés au lieu d'être rendus anneau par anneau.

Les chanfreins : une boîte dont le chanfrein dépasse 2 cm est rendue par ses quatre anneaux, chanfrein compris (c'est
ce qui rend ses épaules à l'idole et ses angles adoucis à la taverne) ; en dessous, la boîte reste une **boîte**,
réglable à la taille dans l'éditeur, et ses arêtes sont vives. Reste donc, à l'échelle du millimètre, une arête vive
là où le kit en adoucit une. Voir l'extension demandée.

### Métadonnées de taille

La taille déclarée d'un modèle était mesurée **avant** la pose au repos de ses nœuds : une cuve inclinée, une rame
sortie, un canon relevé étaient comptés ailleurs qu'où ils se trouvent. `writeVehicleGlb` mesure maintenant le modèle
posé (`posedBounds`). Les octets des GLB ne changent pas ; 45 tailles déclarées sont corrigées, dont les deux que la
production 2D avait relevées : bétonnière 4,11 → 4,27 m (mesure 2D : 4,28) et jet d'affaires 6,25 → 5,95 m (mesure 2D :
5,97).

## 5. Extensions du moteur

`loft` est **livré** par ChatGPT (`fix/procedural-loft-kit2`, commit `7f952118`) et correspond à la demande : sections de
même longueur, `closed`, `caps`, expressions partout, construit sur `rings()`. La passerelle s'en sert pour les coques,
les panneaux, les ellipsoïdes, les triangles isolés et toute pièce que l'ajustement déforme. Sans lui, 13 modèles
perdaient leur carrosserie ; avec lui, les 125 passent sous le centimètre.

Demande qui reste, par ordre d'intérêt :

1. **`bevel` sur `box`** (seule différence visuelle restante). Le kit chanfreine ses boîtes
   (`bevelBox`, chanfrein = 12 % de la plus petite demi-dimension) ; une boîte à arêtes vives dépasse parfois d'une
   surface courbe. La passerelle sait déjà rendre le chanfrein exact, mais seulement en `loft` de quatre anneaux : le
   faire pour les 2 512 boîtes ferait passer les recettes de 2,5 à 6,2 Mo **et** transformerait des boîtes réglables au
   curseur en nuages de points, ce qui va contre l'objectif de l'éditeur. Le compromis retenu : le `loft` au-dessus de
   2 cm de chanfrein (3,1 Mo), la boîte en dessous. Un champ `bevel` (0 à 0,5, défaut 0) réglerait les deux à la fois.
2. Une pièce `quad`/`polygon` (panneau plat) : éviterait un `loft` de huit points pour 814 panneaux.
3. `shift` sur le dessus d'un `extrude` (sommet décalé) : trois modèles l'utilisent.
4. Matériaux : une recette ne porte qu'une couleur, pas le métallique, la rugosité ni l'émission.

## 6. Ce que le schéma ne portera jamais

Une recette décrit **une forme au repos**, pas un modèle complet. Restent donc hors de sa portée, et doivent être
préservés par le GLB lui-même (ce que fait la passerelle : elle ajoute la recette, elle ne remplace rien) :

- les nœuds, donc les **animations** (portes, drapeaux, manivelles, tourelles) et les **sockets** ;
- les **états visuels** (`damaged-light`, `damaged`), qui sont des fichiers à part ;
- les colliders, les LOD, les identifiants et les métadonnées.

Rouvrir un modèle dans l'éditeur et le régénérer donne donc une forme statique : c'était déjà le cas des modèles
historiques du Kit 2, qui n'avaient ni animation ni socket. L'éditeur doit le dire clairement à l'utilisateur.

## 7. État des travaux

| Travail autorisé | État |
|---|---|
| Ellipsoïdes tournés | rendus anneau par anneau, exacts |
| Deux écarts de couleur de la camionnette | corrigés (quadrilatère réel, sens d'enroulement) |
| Écarts dimensionnels restants | aucun au-dessus de 1 cm |
| Métadonnées dimensionnelles | mesurées sur le modèle posé ; 45 tailles corrigées |
| 125 recettes avec le `loft` du moteur | faites |
| Fidélité géométrique **et** visuelle | mesurée et comparée au rendu, modèle par modèle |
| Recettes insérées dans les GLB | `asset.extras.warlikeProcedural`, géométrie, animations et sockets intacts |
| SHA-256 et manifestes | régénérés (`build-warlike-originals.mjs`, et les lots véhicules pour les tailles) |
| Tests de non-régression | `tests/warlike-kit2-procedural.test.mjs` sur les 125 modèles |

Reste à faire, hors de ce lot : synchronisation de la boutique (en attente de validation) et certification WQI.01.
