# SCENE.HOME.01 — la vue Scène à l'ouverture d'un projet 3D

## Avant
La caméra d'édition 3D n'appartient à aucun projet : à l'ouverture, elle restait là où le projet précédent l'avait laissée, ou sur sa valeur de départ (cible `[9, 0, 6]`, à 25 m). Dans un projet vierge, un objet de 1 m créé au centre de la vue faisait quelques pixels, caché sous son gizmo.

## Maintenant
À la création et à l'ouverture d'un projet (`createProject`, `openProject`), l'éditeur place sa caméra d'édition :

- scène vide : sur l'origine du monde, à 10 m, comme une scène neuve de Godot ;
- scène avec du contenu : cadrée sur ce contenu, quelle que soit la sélection, sans jamais reculer au-delà de 60 m (cadrer un terrain entier n'est pas une première image utile). Les caméras et les lumières directionnelles ne comptent pas.

« Cadrer » (F) sur une scène vide revient aussi à l'origine.

## Ce qui ne change pas
- Seule la caméra d'édition bouge : aucune entité, aucun composant, aucune clé de stockage, aucun format (WL-COMPAT-001). L'angle de vue (yaw, pitch) est conservé.
- Rien ne bouge pendant Play, ni dans un jeu exporté : `homeView3d()` est une fonction pure de `js/core/viewport-3d-shared.js`, appelée par `js/editor.js` seulement.
- L'Inspector n'est pas modifié.

## Preuves
- `tests/scene-home-view-3d.test.mjs` : scène vide, contenu, limite de recul, bornes non mesurables.
- Navigateur réel, en local : `scripts/test-gizmo-drag-browser.mjs` et `scripts/test-scene-history-play-browser.mjs` passent sans changement ; capture d'un projet vierge avec un objet créé, bien visible.
- Non vérifié : les autres scripts navigateur qui ne règlent pas eux-mêmes `view3d` ; la CI de la PR doit le dire.
