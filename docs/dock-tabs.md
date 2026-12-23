# DOCK.TABS.01 — la barre de titre du dock du bas

## Constat (mesuré à 1280, 1440 et 1920 px)
La barre était verrouillée sur une ligne de 29 px alors que son contenu est plus large que le dock à 1440 px et en dessous : les trois menus « Assets / Fonts », « Audio Mixer » et « Game Cursor » étaient écrasés à 36 px, leur libellé cassé sur trois lignes et coupé ; « Créer depuis un clip de la sélection » était tronqué. Ouverts, ces menus affichaient leur contenu hors de la ligne, donc invisible.

## Correction (présentation seule)
`css/dock-tabs.css` : la barre reste sur une ligne de 29 px ; chaque élément garde son libellé sur une ligne et sa largeur naturelle ; ce qui ne tient pas se rejoint en faisant défiler la barre sur le côté. Les deux boutons de fenêtre restent collés à droite. Les trois menus ont l'aspect de boutons, et tant que l'un d'eux est ouvert la barre s'agrandit pour montrer son contenu.

Essai rejeté : laisser la barre passer sur deux lignes. La CI l'a refusé à juste titre (`scripts/test-reference-editor-browser.mjs`) : dans le panneau Project par défaut de 180 px, la deuxième ligne prenait la place de la grille d'assets.

Limite : à 1440 px, « Assets / Fonts », « Audio Mixer » et « Game Cursor » ne sont visibles qu'après défilement de la barre (molette horizontale, Maj + molette, pavé tactile). Tout afficher sans défilement demanderait de regrouper ces trois menus ou de raccourcir des libellés : un changement de contenu, pas de style.

Aucun balisage, aucune donnée, aucun comportement modifié ; rien n'est masqué.

## Preuves
- `tests/dock-tabs.test.mjs`.
- Navigateur réel, en local, à 1280, 1440 et 1920 px : barre de 29 px, aucun libellé sur plusieurs lignes ; hauteur du panneau Project et de la grille d'assets identiques à `main` ; les trois menus s'ouvrent et leur contenu est visible ; l'onglet Console reste cliquable ; aucune erreur JavaScript.
- Non vérifié : projet 2D, autres dispositions du dock (fenêtres détachées, dock agrandi).
