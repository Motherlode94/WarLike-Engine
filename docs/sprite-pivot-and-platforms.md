# Pivot de sprite, poignée Pivot / Center et plateformes mobiles (SP.02, SP.03, PHY.02)

## SP.02 — un seul pivot pour tous les systèmes 2D

Un objet 2D est son rectangle (x, y, largeur, hauteur) tourné de `rotation` degrés **autour de son pivot de sprite** (Sprite Renderer → Pivot ; centre par défaut). Les mêmes fonctions (`js/core/sprite-pivot-2d.js`) servent partout :

| Système | Comportement |
| --- | --- |
| Rendu (éditeur, Play, jeu exporté) | rotation autour du pivot |
| Rapier 2D | centre du corps décalé pour tourner autour du pivot |
| Hiérarchie (parent / enfant) | la position locale est mesurée entre pivots ; un parent qui tourne entraîne ses enfants rigidement autour de **son** pivot |
| Scripts Unity (WarScript) | `transform.position` est le pivot, comme dans Unity |
| Sélection dans la vue Scène | le clic et le rectangle de sélection suivent le sprite tel qu'il est dessiné (tourné) ; « Cadrer » (F) aussi |
| Inspector → Pivot | changer le pivot ne déplace pas le sprite dessiné (le rectangle est recalé s'il est tourné) |
| Outil Échelle (R) | agrandit autour du pivot ; l'outil Rectangle (T) garde le coin haut-gauche |
| Édition du collider (Rapier 2D) | contour et poignées tournés avec le sprite. Avec le solveur interne, les colliders restent alignés sur les axes |

Avec le pivot au centre (cas de tous les objets créés avant le pivot réglable), les résultats sont identiques à avant.

## SP.03 — poignée Pivot / Center

Bouton **◉ Pivot / ◎ Center** dans la barre d'outils de la vue Scène, raccourci **Z** (comme le « Tool Handle Position » d'Unity), en 2D et en 3D. Préférence d'éditeur (`warlike.editor.toolHandlePosition`), jamais écrite dans le projet.

- **Pivot** : le gizmo est sur le pivot de l'objet actif (le dernier sélectionné) ; l'outil Rotation tourne chaque objet sur lui-même.
- **Center** : le gizmo est au centre de la sélection ; l'outil Rotation fait tourner les objets **autour** de ce centre ; en 2D l'outil Échelle garde le centre de chaque sprite et écarte les objets du centre (échelle uniforme).

## PHY.02 — transport sur plateformes mobiles

Une plateforme est un objet avec un **Rigidbody 2D Kinematic** (2D) ou un **Rigidbody `Is Kinematic`** (3D) et un collider solide, déplacé par un script (`transform.position`, `Translate`, vitesse), une animation ou une Timeline. Aucun composant « plateforme » n'est ajouté : c'est le moteur qui transporte.

- Sont transportés : en 2D les Rigidbody 2D Dynamic posés dessus ; en 3D les Character Controller et les Rigidbody dynamiques posés dessus. Les piles (caisse sur caisse) suivent ensemble.
- Une plateforme Kinematic 2D qui monte soulève ce qui est dessus au lieu d'être bloquée par lui.
- Un mur arrête un passager ; un corps qui saute (vitesse vers le haut) n'est pas transporté ; les enfants de la plateforme suivent par la hiérarchie (pas deux fois) ; un déplacement de plus de 512 px (2D) ou 8 m (3D) en une image est une téléportation : rien n'est transporté.
- Translation seulement : une plateforme qui tourne ne fait pas tourner ses passagers.
- Fonctionne avec le solveur interne et Rapier (2D et 3D), dans l'éditeur et dans le jeu exporté.

L'ancienne « plateforme mobile » WarLike (`platformMotion`) des anciens projets garde son propre comportement.

## Tests

- `tests/sprite-pivot-sync-2d.test.mjs`, `tests/platform-transport.test.mjs`, `tests/gizmos-genres.test.mjs`
- Navigateur : `scripts/test-sprite-pivot-platform-browser.mjs` (éditeur 2D, Play 2D solveur interne et Rapier, Play 3D Rapier, jeu exporté 2D).
