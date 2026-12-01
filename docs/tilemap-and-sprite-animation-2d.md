# WarLike 2D — Tilemap Editor et animation de sprites

> Extension de la PR #63 fusionnée : même WarLike Engine, même WarLike Editor, **aucun moteur 2D séparé**.

## Peindre un niveau Tilemap 2D

1. Ouvrir un projet **2D**, hors mode Play.
2. Cliquer sur **＋ Tilemap** dans la barre flottante de la Scene View, ou sur **＋ Créer → Objets 2D → Tilemap 2D**.
3. Sélectionner le GameObject `Tilemap 2D` dans la Hierarchy.
4. Activer **Peindre** dans la barre du viewport et sélectionner un type de tuile : **Herbe**, **Terre**, **Mur**, **Pierre**, **Eau**, ou **Effacer**.
5. Peindre en cliquant/glissant sur le Canvas de scène ; la grille utilise une taille de cellule de 32 pixels par défaut, configurable dans `tilemap2d.tileSize`.
6. Lâcher la souris : le geste est ajouté à l'historique **Undo/Redo**, et ses cellules sont conservées dans les entités enregistrées/exportées. Décocher **Peindre** pour retrouver les Gizmos normaux.
7. Tester en **Play** ; les tuiles Mur/Pierre bloquent le personnage en utilisant les collisions 2D natives, les autres sont non solides.

### Format et contraintes

Le Tilemap est un **GameObject de scène**, avec les données `tilemap2d: {tileSize,columns,rows,cells,visible}`. Les cellules sont stockées en dictionnaire parcimonieux `"col,row": "grass" | "earth" | "wall" | "stone" | "water"` ; leur conversion en rectangles de collision se fait à l'exécution sans multiplier les GameObjects enfants. Le rendu est assuré par le moteur Canvas2D existant, **également dans le jeu Web exporté** à condition que les tests d'export soient validés.

L'éditeur actuel peint des tuiles de couleur natives, pas encore des motifs provenant d'un atlas PNG. C'est une première Tile Palette fonctionnelle, pas encore un équivalent du Tilemap Editor Unity complet. Il manque notamment palettes multi-atlas, pinceaux personnalisés, RuleTiles, couches, détection de voisinage, découpage de Tilemap par chunks et collision polygonale optimisée.

## SpriteAnimation2D

Un Sprite 2D peut porter `spriteAnimation2d` avec les propriétés :

| Propriété | Effet |
| --- | --- |
| `enabled` | Active l'animation d'une sprite sheet |
| `frames` | Nombre de frames horizontales de même taille |
| `fps` | Nombre de frames par seconde |
| `loop` | Recommencer ou arrêter sur la dernière frame |
| `preview` | Autoriser une prévisualisation dans l'éditeur |

Dans le projet, affecter au GameObject un `spriteDataUrl` correspondant à une image PNG **horizontale** contenant les frames successives ; le Renderer extrait ensuite la frame active sans créer de nouvelles images. La sprite sheet doit être chargée avec le pipeline d'assets disponible. Le bouton **＋ Créer → Sprite / Rectangle** ajoute les composants `spriteRenderer2d` et `spriteAnimation2d` (initialement désactivé).

### Limites et suite

- Il n'y a pas encore d'éditeur de courbes, timeline d'événements d'animation, state machine Animator2D ni retargeting 2D.
- Le contrôleur d'animation de sprite travaille sur une ligne horizontale unique ; les grilles multidirectionnelles et les spritesheets irrégulières restent à développer.
- Tester en navigateur réel la peinture après sélection d'un Tilemap, la détection de collision, Stop/Play, la persistance après recharge et l'export.
- Les tests unitaires du noyau sont dans `tests/tilemap-sprite-animation-2d.test.mjs`.

### Architecture

**WarLike Editor** fournit la palette et le pinceau ; **WarLike Engine** assure le rendu, les collisions et le calcul des frames. Le jeu exporté n'emporte pas l'interface d'édition et conserve les données `tilemap2d` et `spriteAnimation2d` dans la scène.

## Terrains (autotile) — 1er décembre 2026

Un terrain se peint comme une tuile, et ses bords se choisissent seuls : chaque cellule prend la tuile qui correspond à ses voisines du même terrain (haut, droite, bas, gauche), pendant qu'on peint, qu'on efface ou qu'on remplit.

- **Essayer tout de suite.** Onglet TileMap → « Terrain herbe (exemple) » ajoute un atlas de quatre tuiles d'herbe (Kenney, CC0) et son terrain. Le bouton ne fait rien si le TileMap a déjà un atlas.
- **Avec son propre atlas.** Sélectionner dans l'atlas la première tuile du terrain, choisir la disposition, puis « ＋ Terrain ». Dispositions : plateforme (gauche, milieu, droite, remplissage), rangée de 3, colonne de 3, bloc 3 × 3, grille 4 × 4 des 16 masques.
- **Outils.** Pinceau, ligne, rectangle, remplissage et gomme fonctionnent tous avec un terrain. Le remplissage traite un terrain comme une seule zone.
- **Données.** `tilemap2d.terrains` contient `{name, layout, origin, variants}` ; `variants` liste les 16 tuiles par masque (N=1, E=2, S=4, O=8). Rien n'est ajouté par cellule : une cellule appartient à un terrain quand sa tuile fait partie de ses variantes. Une carte peinte avec des terrains s'ouvre donc et s'affiche à l'identique dans un build qui ne les connaît pas, et une carte ancienne se comporte comme avant.
- **Limites.** Les raccords tiennent compte des quatre voisines directes, pas des diagonales : pas de coins intérieurs. Deux terrains voisins ne se mélangent pas. Seule la couche active est raccordée. « − Terrain » retire la définition et laisse les cellules telles qu'elles sont. Les tuiles de couleur intégrées (Herbe, Mur…) n'ont pas de variantes.

- **Vérifié dans un navigateur.** `npm run test:groups:browser` (Chrome) peint une rangée, une cellule seule et une colonne avec un terrain « plateforme », puis lit les pixels du jeu, dans le Play de l'éditeur et en jeu exporté : chaque cellule montre la tuile choisie d'après ses voisines. Le même essai vérifie le Y-sort (l'objet placé plus bas à l'écran est dessiné devant, quel que soit l'ordre de la scène). 
- **Vérifié à la souris.** `npm run test:tilemap:browser` (Chrome) se sert de l'onglet TileMap comme une personne : boutons, listes et souris sur la vue Scène. « ＋ Tilemap », « Terrain herbe (exemple) », puis pinceau (un trait de quatre cellules, une cellule seule, une cellule ajoutée au bout), rectangle, ligne, remplissage d'un terrain par une tuile simple, gomme au milieu d'une plateforme (les deux moitiés referment leurs bords) ; Ctrl+Z / Ctrl+Y (un geste = une étape) ; enregistrement, rechargement de la page et réouverture du projet (mêmes cellules, et le terrain se raccorde encore) ; Play (un corps physique se pose sur la plateforme peinte) et Stop. Non couvert : l'import d'un atlas PNG par le sélecteur de fichier, les couches, les motifs, les routes et les quartiers.

Code : règles dans `js/core/tilemap-2d.js` (`addTerrain2d`, `connectTerrains2d`, `terrainVariants2d`), interface dans `js/ui/tilemap-editor-2d.js`. Tests : `tests/tilemap-terrains.test.mjs`.
