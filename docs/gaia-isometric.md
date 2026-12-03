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

## Limites

- Collisions : chaque tuile solide est une boîte au centre de son losange (moitié de sa largeur et de sa
  hauteur), pas un losange exact.
- La végétation est dessinée avec la couche de tuiles : un personnage passe devant elle, pas derrière.
- Pas encore de hauteur par cellule (empilement « Z as Y » de Unity).

## Tests

`tests/gaia-2d.test.mjs` (aller-retour cellule ↔ point, losanges, peinture, collisions, dessin, monde
isométrique) et `scripts/test-gaia-2d-browser.mjs` (bascule de grille, monde isométrique, pinceau à la souris).
