# Modèles procéduraux 3D

Générateur de modèles 3D à partir d'une **recette** de paramètres et de pièces. Il s'inspire de Simple Procedural Asset Creator (Unreal / Fab).

C'est un outil, pas du gameplay : le moteur connaît des formes et des paramètres, jamais l'usage d'une clôture ou d'une épée. Les générateurs d'exemple sont des fichiers de données (`assets/procedural/*.json`) que tu peux copier et modifier.

## Dans l'éditeur

1. Ouvre **Project › ＋ Créer un asset › Modèle procédural 3D…**.
2. Choisis la recette de départ :
   - un **exemple** : clôture, colonne, échelle, arbre simple, rocher, bouteille, épée ;
   - un fichier **.json** ;
   - ou **Recette du modèle sélectionné**, pour reprendre un modèle déjà généré.
3. Règle les paramètres (curseurs ou valeurs). L'aperçu se met à jour : glisser dessus pour le tourner. Le nombre de triangles et la taille en mètres sont affichés dessous.
4. Puis choisis une action :
   - **Créer l'asset et son prefab** : crée un modèle GLB du projet et un prefab à sa taille réelle (64 unités de scène par mètre), prêt pour la Scène ou le pinceau d'objets ;
   - **Créer et placer dans la scène** : fait la même chose, puis pose l'objet là où regarde la caméra de la Scène ;
   - **Appliquer aux objets sélectionnés** : donne les valeurs actuelles aux objets procéduraux sélectionnés (un nouveau modèle partagé entre eux, posé au même endroit) ;
   - **Enregistrer la recette (.json)** : télécharge la recette avec les valeurs actuelles.

Le modèle est un GLB ordinaire du projet :
- conservé dans la bibliothèque locale ;
- enregistré avec le projet et emporté à l'export Web, comme un modèle importé ;
- placé, déplacé, mis en collision et mis en prefab comme n'importe quel modèle.

Le GLB garde sa recette dans `asset.extras.warlikeProcedural`, et l'objet posé la garde dans `proceduralModel` ; c'est ce qui permet de la rouvrir.

## Recettes

```json
{"schema":"warlike.procedural.v1","name":"Pilier","category":"Buildings","seed":1,
 "params":[{"id":"height","label":"Hauteur (m)","value":3,"min":1,"max":10,"step":0.5}],
 "parts":[{"type":"box","size":[0.5,"height",0.5],"at":[0,"height/2",0],"color":"#c9c2b2"}]}
```

Toute valeur numérique peut être une expression sur les paramètres : `+ - * / ( )`, et les fonctions `min`, `max`, `abs`, `floor`, `round`, `sqrt`, `sin`, `cos` (en degrés). Aucun autre code ne s'exécute.

Chaque pièce accepte `at` (position), `rotate` (degrés), `scale` et `color` (`#rrggbb`). Les unités sont en mètres, Y vers le haut.

| Pièce | Champs | Usage |
|---|---|---|
| `box` | `size`, `bevel` (0 à 0,5, défaut 0) | Planches, socles, poutres |
| `cylinder` | `radius`, `radiusTop` (0 = cône), `height`, `segments`, `caps` | Poteaux, troncs, cônes de feuillage |
| `sphere` | `radius`, `segments`, `rings`, `noise` (bosses aléatoires), `squash` | Rochers, boules, buissons |
| `revolve` | `profile` [[rayon, hauteur]…], `segments` | Colonnes, bouteilles, vases (révolution autour de Y) |
| `extrude` | `shape` (`rect`, `circle`, `points`), `path` (points, `line` + `axis`, `arc` / `circle` + `radius`), `taper` [début, fin] | Rails, lames, moulures, tuyaux (forme balayée le long d'un chemin) |
| `loft` | `sections` (anneaux de points XYZ ordonnés, même nombre de points), `closed` et `caps` (vrais par défaut) | Enveloppes et carrosseries définies par sections |
| `repeat` | `count`, `path` (copies réparties, `align`) ou `step`, `jitter` {`rotate`, `scale`, `offset`}, `part` | Poteaux d'une clôture, barreaux, étages |

Le chanfrein `bevel` est une fraction de la plus petite dimension entière de la boîte, avant `scale`. La valeur est bornée à [0, 0,5] et accepte une expression. Zéro conserve exactement la boîte historique. Les anneaux terminaux limitent leur découpe aux dimensions restantes, notamment aux valeurs extrêmes ; le maximum peut produire des faces d'aire nulle.

Le loft accepte 2 à 256 sections de 3 à 256 points chacune. Les coordonnées acceptent des expressions. L'ordre des points doit être cohérent et orienté vers l'extérieur ; les bouchons utilisent un éventail de triangles, adapté aux sections terminales planes convexes. Avec `closed:false`, les extrémités ne sont pas bouchées. Le budget global de sommets s'applique également aux lofts répétés.

Le hasard (`jitter`, `noise`) dépend de `seed` : une recette donne toujours le même modèle.

Limites : 256 pièces, 200 000 sommets, 128 segments par pièce, 512 copies par répétition.

## Pour les scripts

| Méthode | Appel |
|---|---|
| WarScript | `Procedural.Set(GameObject objet, string paramètre, float valeur)` reconstruit le modèle et renvoie la valeur gardée (bornée par la recette). `Procedural.Get(objet, paramètre)` lit la valeur. |
| Blueprint / WarNode | Action « Modèle procédural · Régler un paramètre » (Rendu). Donnée « Modèle procédural · Lire un paramètre ». |

Les mêmes valeurs réutilisent le même modèle : un script qui fixe la même valeur à chaque image ne recrée rien. Les changements faits pendant le jeu sont annulés à Stop, comme les autres.

Modules :
- `js/core/procedural-mesh.js` : géométrie, GLB, expressions (fonctions pures) ;
- `js/core/procedural-runtime.js` : objets et scripts ;
- `js/ui/procedural-model-window.js` : la fenêtre.

## Validation

- `tests/procedural-mesh.test.mjs` :
  - expressions sûres ;
  - faces orientées vers l'extérieur pour chaque forme ;
  - GLB relu par le chargeur du moteur ;
  - tous les exemples, aux valeurs minimales et maximales de chaque paramètre ;
  - WarScript et Blueprint.
- `scripts/test-procedural-models-browser.mjs` (vrai navigateur) :
  - création depuis Project, réglages et aperçu ;
  - objet placé à sa taille réelle, avec son prefab ;
  - déplacement par l'Inspector ;
  - recette rouverte depuis la sélection ;
  - « Appliquer aux objets sélectionnés » ;
  - Play avec un script `Procedural.Set` ;
  - Stop qui restaure la scène ;
  - sauvegarde, rechargement de la page et réouverture : modèle restauré et dessiné ;
  - export : le GLB part avec les assets du projet.

## Limites connues

- La régénération produit une géométrie statique. Elle ne reconstruit pas les nœuds, armatures, animations, sockets, LOD, états ni matériaux avancés du GLB d'origine ; conserver celui-ci séparément.
- 3D seulement ; les sprites 2D / iso viendront plus tard.
- Couleurs unies par pièce : pas encore de textures ni d'UV.
- Un modèle reconstruit par un script pendant le jeu existe le temps de la partie. Vérifié dans le Play de l'éditeur ; pas encore vérifié dans un paquet de jeu exporté.
