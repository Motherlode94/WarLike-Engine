# DOCK.TABS.01 — la barre de titre du dock du bas

## Constat (mesuré à 1280, 1440 et 1920 px)
La barre était verrouillée sur une ligne de 29 px alors que son contenu est plus large que le dock à 1440 px et en dessous : les trois menus « Assets / Fonts », « Audio Mixer » et « Game Cursor » étaient écrasés à 36 px, leur libellé cassé sur trois lignes et coupé ; « Créer depuis un clip de la sélection » était tronqué. Ouverts, ces menus affichaient leur contenu hors de la ligne, donc invisible.

## Correction (présentation seule)
`css/dock-tabs.css` : chaque élément garde son libellé sur une ligne et sa largeur naturelle ; la barre prend une deuxième ligne quand une seule ne suffit pas (1280 et 1440 px), et reste sur une ligne à 1920 px. Les trois menus ont l'aspect de boutons, comme leurs voisins, et leur contenu s'affiche quand on les ouvre.

Coût assumé : à 1440 px et en dessous, la barre occupe 67 px au lieu de 29.

Aucun balisage, aucune donnée, aucun comportement modifié ; rien n'est masqué.

## Preuves
- `tests/dock-tabs.test.mjs`.
- Navigateur réel, en local, aux trois largeurs : aucun libellé sur plusieurs lignes, aucun élément hors de la barre ; les trois menus s'ouvrent et leur contenu est visible ; l'onglet Console reste cliquable ; aucune erreur JavaScript.
- Non vérifié : projet 2D, autres dispositions du dock (fenêtres détachées, dock agrandi).
