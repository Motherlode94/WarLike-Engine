# Orientation et locomotion (ORIENT.01)

## La règle

Un objet 3D est dessiné tourné de `−rotation` autour de Y. Avec `rotation = 0`, l'avant (+Z) pointe vers +Z ; avec `rotation = 90`, vers −X. Le cap vers une direction `(dx, dz)` est donc `atan2(−dx, dz)`. Tout passe par `js/core/facing.js` : ne pas recalculer un cap ailleurs.

## Ce qui était faux

La navigation, les formations et les quaternions des scripts utilisaient `atan2(dx, dz)`, l'image en miroir : juste à 0° et 180°, de travers à 45°, à reculons à 90°. En plus, un agent avançait à pleine vitesse pendant qu'il tournait.

## Composant « Locomotion · Orientation » (Inspector, Navigation)

| Réglage | Effet |
|---|---|
| Forward Axis | côté du modèle qui est l'avant : +Z, −Z, +X, −X |
| Rotation Offset | correction fine, en degrés |
| Type de déplacement | personnage et chenilles : tourne puis avance ; animal et roues : avance en courbe |
| Vitesse de rotation | 0 = Angular Speed du Nav Mesh Agent |
| Rayon de braquage | roues seulement |
| Pas de côté, Marche arrière | interdits sauf si cochés |

`rotation` reste l'orientation du modèle affiché ; le cap vaut `rotation − décalage`. Nav Mesh Agent, WarScript, Blueprint, Look At, Aim, chemins, poursuite et Animator (`moveX`, `moveY`) suivent le cap. Sans le composant, l'avant est +Z et l'agent se comporte comme un personnage. Un script qui veut tourner l'objet lui-même met `agent.updateRotation = false`.

Une roue sans place pour sa courbe pivote sur place ; elle ne manœuvre pas en plusieurs temps. Un agent qui frôle un voisin peut glisser le long de lui, jusqu'à 45° de son cap.

## Scripts 3D

- `transform.forward`, `LookAt`, `LookRotation`, `RotateTowards` visent ce qui est affiché.
- `eulerAngles` garde les valeurs de l'Inspector ; `Rotate(0, a, 0)` tourne dans le même sens qu'avant.
- `Quaternion.Euler(0, 90, 0) * Vector3.forward` vaut −X, pas +X comme dans Unity : la scène est un repère main droite. Pour un cap calculé à la main : `Mathf.Atan2(-d.x, d.z)`.
- La droite de l'écran, pour un avant `f`, est `(−f.z, 0, f.x)`. `transform.right` reste l'axe +X du modèle.

## Projets existants

Rien n'est réécrit dans les projets. Un script qui compensait déjà le miroir viserait maintenant à l'envers : Projet → « Orientation des scripts 3D » → « Ancienne ». Le choix est enregistré et exporté.
Look At, Aim, chemins, poursuite et les actions Blueprint « regarder » et « avancer » gardent leur ancienne règle (avant = −Z) tant que l'objet n'a pas le composant.

## Tests

`tests/locomotion-orientation.test.mjs` et, en navigateur, `scripts/test-locomotion-browser.mjs` (jeu exporté, modèles réels).
