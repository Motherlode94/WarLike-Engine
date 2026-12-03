# Mode isométrique 2D (Tilemap, Gaia 2D)

Comme la grille « Isometric » de Unity (Grid Cell Layout) : une cellule est un losange deux fois plus large
que haut (2:1).

## Utilisation

- **Onglet TileMap › Grille** : « Grille rectangle » ou « Grille isométrique » pour le Tilemap sélectionné.
  Les cellules sont conservées ; seul leur dessin change. Annuler revient en arrière.
- **⛰ Monde 2D… › Vue isométrique** : Continent, Île, Archipel, Hautes terres et lacs (générateur de la vue de
  dessus) posés sur une grille isométrique.
- Tous les outils visent le losange sous la souris : pinceau (et sa taille), ligne, rectangle, remplissage,
  pipette, route, motif, quartier, pinceau et gomme de végétation.

## Rendu

- Les cellules sont dessinées de l’arrière vers l’avant.
- Style nature : tuiles peintes en losange, **roche et murs en blocs** avec leurs deux faces visibles, eau à
  plat avec écume animée le long des rivages ; végétation debout (arbres, sapins, buissons, rochers…), triée
  par profondeur.
- Sans style : losanges aux couleurs des tuiles, grille isométrique dans l’éditeur.
- Tuiles d’atlas : dessinées dans la boîte du losange, alignées en bas (tuiles isométriques classiques).
- Pour trier les personnages avec la profondeur, utiliser le mode de tri « Axe Y » de la Camera 2D (existant).

## Données

`tilemap2d.layout: 'isometric'` (absent = rectangle, comme avant). `look2d.view: 'iso'` pour le style.
Le Tilemap garde `columns`, `rows` et `cells` ; sa boîte (`w`, `h`) devient (colonnes + lignes) × taille sur
(colonnes + lignes) × taille / 2.

## Lot A — placement, profondeur, déplacements, collisions, chemins (ISO.02, 04, 05, 06, 07)

- **Placement (ISO.02, ISO.04)** : un objet créé ou déposé sur une carte isométrique pose ses pieds (milieu du
  bas) au centre du losange visé. Avec **Snap** activé, un objet déplacé à la souris se cale au centre du
  losange sous ses pieds. L’objet sélectionné montre son losange en jaune.
- **Profondeur (ISO.05)** : une scène avec une carte isométrique trie par les pieds (Y-sort) : personnages,
  arbres, rochers, blocs de roche et murs passent devant ou derrière selon leur position. Camera 2D ›
  « Ordre de la scène, toujours » garde l’ancien ordre. Pour un personnage, mettre le pivot en bas
  (Sprite Renderer › Pivot Y = 1) : sa position est alors celle de ses pieds.
- **Collisions (ISO.07)** : chaque tuile solide est remplie par quatre bandes qui épousent le losange ; un corps
  glisse le long des bords obliques.
- **WarScript `IsoGrid` (ISO.06, ISO.07, ISO.12)** — positions dans les axes du script :
  - `IsoGrid.Direction(Vector2 entrée, int 4|8)` → `"N"`, `"NE"`… `"NW"` (vide si pas d’entrée) ;
    `DirectionIndex` → 0 à 7 ; `Move(entrée, 4|8)` → direction de déplacement à l’écran (pente 2:1 pour les
    diagonales). En 4 directions, on suit les axes de la grille (NE, SE, SW, NW).
  - `WorldToCell(position)`, `CellToWorld(cellule)`, `IsWalkable(position)`.
  - `FindPath(départ, arrivée[, diagonales])` → `Vector2[]` des centres de losanges, en contournant les tuiles
    solides et l’eau, sans couper les coins.

```csharp
public class Marcheur : MonoBehaviour {
    public float speed = 3f; Vector2[] path; int next = 1;
    void Start() { path = IsoGrid.FindPath(transform.position, IsoGrid.CellToWorld(new Vector2(3, 9))); }
    void Update() {
        if (path == null || next >= path.Length) return;
        transform.position = Vector2.MoveTowards(transform.position, path[next], speed * Time.deltaTime);
        if (Vector2.Distance(transform.position, path[next]) < 0.01f) next++;
    }
}
```

## Lot B — caméras isométrique et stratégie (ISO.01, ISO.08)

Trois objets dans **Créer** :

| Objet | Mode | Rendu | Contrôles en Play |
|---|---|---|---|
| **Caméra isométrique 3D** | `sceneCamera3d.mode = 'isometric'` | orthographique, angle fixe | coupés par défaut : suit sa cible |
| **Caméra stratégie (RTS) 3D** | `sceneCamera3d.mode = 'strategy'` | perspective vue de haut | déplacer, zoomer, tourner, incliner |
| **Caméra stratégie (RTS) 2D** | `camera2d.mode = 'strategy'` | Camera 2D | déplacer, zoomer |

Réglages 3D (Inspector, section « Isométrique » ou « Stratégie (RTS) », stockés dans `sceneCamera3d.strategy`) :

- **Angle** (isométrique) : dimétrique 2:1 (30°, celui des jeux en pixel art), isométrique vraie (35,26°)
  ou personnalisé.
- **Orientation** (cap, 45° par défaut), **Zoom** (demi-hauteur visible en mètres) ou **Distance** (stratégie).
- **Contrôles en Play** : ZQSD/WASD et flèches déplacent dans le sens de la vue, les bords de l’écran aussi
  (désactivable), la molette zoome entre un minimum et un maximum, **Q / E** tournent d’un pas (90° par
  défaut, 0 = aucun) avec un fondu, **R / F** inclinent (stratégie, entre deux limites).
- Contrôles coupés : la caméra suit sa **Cible** (action-RPG isométrique).
- Sur un terrain Gaia, le pivot reste dans les limites du terrain.

Camera 2D « Stratégie » : champs `rtsPanSpeed`, `rtsEdgeScroll`, `rtsZoomMin`, `rtsZoomMax`, `rtsControls`
(visibles dans l’Inspector seulement dans ce mode). Le centre reste au-dessus des tilemaps de la scène.

Compatibilité : l’état de la caméra en Play (pivot, cap, zoom) est attaché à l’objet sans être enregistré
(propriété non énumérable, absente du JSON, des sauvegardes et de l’export) ; il est recalculé dès que
les réglages ou le Transform changent, donc Stop rend exactement la caméra d’avant. Les caméras existantes
(fixed, follow, thirdPerson, firstPerson) ne changent pas. WarScript accepte `camera.mode = "isometric"`,
`"strategy"` (3D) et `"strategy"` (Camera 2D).

Ces caméras sont des outils du moteur, sans logique de jeu : la sélection d’unités, les ordres ou tout
autre comportement propre à un jeu restent dans les scripts du projet (WarScript, Blueprint).
## Lot C — hauteurs, escaliers et murs transparents (ISO.09, ISO.10)

### Hauteurs et escaliers (ISO.09)
Dans la barre TileMap, sur une grille isométrique :
- **Hauteur + (iso)** et **Hauteur − (iso)** : chaque cellule parcourue par le trait monte ou descend d'un
  niveau (0 à 8). On vise le dessus de la cellule tel qu'il est dessiné.
- **Escalier (iso)** : pose une rampe qui monte d'un niveau dans le sens choisi (↗ NE, ↘ SE, ↙ SW, ↖ NW).
  Recliquer dans le même sens la retire.

Rendu : une cellule haute est une colonne (dessus relevé, deux faces latérales plus sombres). Le dessus
d'un escalier est incliné et marqué de marches. Les colonnes sont triées en profondeur avec les objets.

Les objets gardent leur position **au sol** (comme le mode « Z as Y » des tilemaps isométriques de Unity) :
le moteur les dessine relevés de la hauteur du sol sous leurs pieds, et les trie après le bloc sur lequel ils
se tiennent. Déplacer un objet avec Snap sur le dessus d'un plateau le pose sur la cellule haute.

Règle de passage (chemins et collisions) : on passe d'une cellule à sa voisine si leurs bords sont à la même
hauteur ; un escalier s'emprunte par son pied ou par son sommet, jamais par ses côtés ; pas de diagonale
au-dessus d'un changement de hauteur.
- `IsoGrid.FindPath` suit cette règle (il monte par les escaliers).
- Les collisions 2D (moteur intégré et Rapier 2D) ajoutent des murs le long des falaises et des côtés
  d'escalier : un corps physique ne monte pas sur un plateau, n'en tombe pas, et prend l'escalier.
- WarScript : `IsoGrid.HeightAt(position)` (hauteur en niveaux, fractionnaire sur un escalier) et
  `IsoGrid.CanStep(depuis, vers)` (deux cellules voisines).

Données (facultatives, sur le tilemap) : `heights` `{"col,row": niveau}`, `stairs` `{"col,row": "NE"|"SE"|"SW"|"NW"}`,
`levelHeight` (unités par niveau, par défaut une demi-tuile). Un tilemap sans ces champs est dessiné,
parcouru et traversé exactement comme avant. La hauteur dessinée des objets est un état de rendu non
enregistré.

### Murs transparents devant le joueur (ISO.10)
Case **« Murs transparents devant le joueur »** dans la barre TileMap (grilles isométriques ; désactivée par
défaut, champ `occlusionFade`, opacité `occlusionAlpha`, 0,3 par défaut). Les blocs et murs dessinés devant un
objet révélé et par-dessus lui deviennent transparents. Objets révélés : tag « Player », type joueur, la
cible de la Camera 2D en mode Follow et, dans l'éditeur, les objets sélectionnés.

## Lot D — monde Gaia en niveaux, objets transparents en 3D, nœuds Blueprint (ISO.11, ISO.10 3D, ISO.12)

### Gaia isométrique en niveaux (ISO.11)
Panneau « ⛰ Monde 2D… », vue isométrique, champ **Niveaux de relief (iso, 0 = plat)** :
- le relief du monde au-dessus des plages est découpé en niveaux (1 à 8). L'eau et les plages restent au
  niveau 0 ;
- les petites terrasses (moins de 6 cellules) prennent le niveau de leurs voisines, et deux voisines ne
  diffèrent jamais de plus d'un niveau ;
- des escaliers sont posés entre les zones. Là où aucun escalier ne tient (poche étroite entre des rochers),
  la plus petite zone prend le niveau de sa voisine. Toute zone accessible sur le monde plat reste
  accessible avec les hauteurs (même règle de passage que les chemins).

0 (valeur par défaut de l'ancien format) donne le monde plat d'avant. Jusqu'à 256 × 256 tuiles.

### Objets transparents devant la cible, en 3D (ISO.10)
Camera 3D en mode Isométrique ou Stratégie, case **« Objets transparents devant la cible »** (cochée pour
les caméras créées depuis le menu Créer, décochée pour une caméra enregistrée sans ce réglage) et
**Opacité** (0,3 par défaut). En Play, chaque objet traversé par la ligne de vue entre la cible et la
caméra (au centre et vers le haut de la cible) est dessiné transparent. Jamais : la cible et ses enfants,
le terrain, l'eau, les routes, un objet qui contient la cible. Les boîtes sont alignées sur les axes (la
rotation d'un objet n'est pas prise en compte).

### Nœuds Blueprint / WarNode de la grille isométrique (ISO.12)
Nœuds de données « Grille iso · … » (cellules en Vector2 colonne, ligne ; points en unités de scène, comme
X et Y du Transform) :

| Nœud | Entrées | Sortie |
|---|---|---|
| Cellule de l'objet | objet | Vector2 (−1, −1 hors de la carte) |
| Point → cellule | point | Vector2 |
| Centre de la cellule | cellule | Vector2 (point au sol) |
| Position pour poser l'objet sur la cellule | objet, cellule | Vector2 (X, Y à donner à « Définir la position ») |
| Cellule praticable | cellule | booléen |
| Hauteur de la cellule | cellule | nombre (niveaux) |
| Passage possible entre deux cellules | départ, arrivée | booléen |
| Longueur du chemin | départ, arrivée | nombre de cellules (0 si aucun chemin) |
| Cellule n du chemin | départ, arrivée, index | Vector2 |
| Prochaine cellule vers… | départ, arrivée | Vector2 |
| Direction | entrée (x droite, y haut) | texte N, NE, E… |

## Limites

- Collisions : quatre bandes par losange, pas un polygone exact.
- Hauteurs : 8 niveaux au plus ; un corps physique entrant par le côté d'un escalier est arrêté (pas de
  montée en biais). Masquage en 3D : boîtes alignées sur les axes.

## Tests

- `tests/isometric-2d.test.mjs`, `scripts/test-iso-2d-browser.mjs` (workflow `iso-2d-browser.yml`) : lot A.
- `tests/strategy-camera.test.mjs`, `scripts/test-strategy-camera-browser.mjs` (workflow `strategy-camera-browser.yml`) : lot B.
- `tests/iso-heights-2d.test.mjs`, `scripts/test-iso-heights-browser.mjs` (workflow `iso-heights-browser.yml`) : lot C.
- `tests/iso-lot-d.test.mjs`, `scripts/test-iso-lot-d-browser.mjs` (workflow `iso-lot-d-browser.yml`) : lot D.

`tests/gaia-2d.test.mjs` (aller-retour cellule ↔ point, losanges, peinture, collisions, dessin, monde
isométrique) et `scripts/test-gaia-2d-browser.mjs` (bascule de grille, monde isométrique, pinceau à la souris).
