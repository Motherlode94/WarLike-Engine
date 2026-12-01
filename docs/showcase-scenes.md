# Vitrines jouables

Deux scènes complètes, créées en un clic et jouables aussitôt, pour voir ce que le moteur dessine
et simule sans rien régler : `GameObject ▸ Vitrines jouables`, ou le menu Créer, groupe
« Vitrines jouables ». `Ctrl+Z` retire toute la vitrine. Ce qui était déjà dans la scène reste.

## Vitrine 3D · Vallée (projet 3D)

131 objets. Un personnage en vue de dos (ZQSD, Maj, Espace, souris) dans une clairière :

- prairie de 280 m, collines à l'horizon que la brume efface l'une derrière l'autre ;
- forêt, rochers, fleurs, lac avec canoë, chemin de dalles ;
- camp : tente, feu (lumière et particules), bûches, deux caisses physiques à pousser ;
- obélisque lumineux entouré de colonnes, trois lanternes ;
- **Sky** : départ à 16 h 12, une journée en 6 minutes → coucher du soleil, nuit étoilée, aube ;
- **Weather** : dégagé, nuages, pluie, brouillard, à tour de rôle ;
- **Global Volume** : brume de vallée (brouillard avec hauteur), bloom, contraste, vignette ;
- **Box Volume** autour du camp : blanc plus chaud.

## Vitrine 2D · Plateforme (projet 2D)

125 objets. Un héros (Q/D ou flèches, Espace, Maj) sur un parcours de sauts :

- trois tronçons de sol, neuf toits, seize pièces à ramasser (objectif compté), une étoile d'arrivée ;
- caisses avec un vrai corps physique, chute rattrapée par un point de reprise ;
- quatre lanternes qui comptent la nuit ;
- **Sky** : départ à 15 h 36, une journée en 5 minutes ; **Weather** changeante ; **Global Volume** :
  brume au pied du parcours, bloom léger, vignette.

## Construction

`js/core/showcase-kits.js` : deux fonctions pures qui rendent des objets de scène. Elles n'emploient
que des éléments livrés avec le moteur (Kenney Nature Kit, Kenney Platformer Art Deluxe, personnage
Quaternius, primitives) et des composants existants. Outil d'éditeur : un jeu exporté emporte les
objets, pas le constructeur.

## Vérifié

- `tests/showcase-kits.test.mjs` : modèles et sprites présents au catalogue, même scène à chaque
  création, sol sous le personnage, rien de solide au départ ni derrière lui, pièces et décor non
  bloquants, objectifs, composants de rendu, refus hors du bon type de projet et pendant le jeu.
- `npm run test:showcase:browser` (Chrome, rendu logiciel) : création par la commande du menu,
  dessin dans la vue Scène, Play au vrai clavier (le personnage marche ; le héros se pose, court,
  saute et ramasse une pièce), horloge du Sky jusqu'à la nuit, Stop qui rend la scène, `Ctrl+Z`.

## Non vérifié, limites

- Vu seulement sur le rendu logiciel de la machine de test, en basse résolution : l'allure sur une
  vraie carte graphique n'a pas été regardée.
- La vitrine exportée en jeu n'a pas été rejouée (l'export des mêmes composants l'a été, voir
  `docs/scene-atmosphere.md`).
- Pas d'ennemis ni de combat dans ces deux scènes : elles montrent le rendu, la physique et le
  contrôle. Les arbres de la vitrine 3D n'ont pas de collision.

## Jouables depuis le site

Les deux vitrines sont aussi des jeux hébergés par le lecteur du site, construits par le même
module que « Créer → Vitrine » (`js/core/showcase-kits.js`), donc sans copie qui puisse diverger :

- `play.html?game=vitrine-2d` — Vitrine 2D · Plateforme ;
- `play.html?game=vitrine-3d` — Vitrine 3D · Vallée.

Ajouter `&bench=1` lance le banc d'essai en jeu réel (docs/browser-diagnostic.md).
