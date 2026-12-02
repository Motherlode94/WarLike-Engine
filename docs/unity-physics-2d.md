# Colliders 2D d'Unity dans WarLike Engine

Depuis le 2 décembre 2026, Add Component › Physics 2D (projets 2D) propose les colliders d'Unity comme vrais composants, avec leurs réglages sous leurs noms anglais. Ils fonctionnent en Play et dans le jeu exporté, sur le solveur 2D de WarLike.

| Composant | Réglages | En Play |
| --- | --- | --- |
| **Box Collider 2D** | Is Trigger, Used By Effector, Used By Composite, Offset, Size (0 = taille du sprite), Edge Radius, Layer, Layer Mask | Rectangle ; Edge Radius arrondit les coins et agrandit la boîte de ce rayon, comme Unity |
| **Circle Collider 2D** | …, Radius (0 = ajusté) | Cercle centré sur l'objet |
| **Capsule Collider 2D** | …, Size, Direction (Vertical, Horizontal) | Capsule ; le petit côté donne le diamètre |
| **Composite Collider 2D** | Is Trigger, Geometry Type (Polygons, Outlines), Offset | Fusionne les Box/Circle/Capsule Collider 2D cochés « Used By Composite » sur l'objet et ses enfants (sans Rigidbody 2D propre), et les tuiles d'un Tilemap Collider 2D coché. Polygons : rectangles pleins fusionnés. Outlines : contours seuls. Ajoute un Rigidbody 2D statique |
| **Custom Collider 2D** | Is Trigger, Offset, Shapes | Formes décrites en texte, en px depuis le coin de l'objet : `box x,y w,h`, `circle x,y r`, `polygon x,y x,y …`, `edges x,y x,y …`, séparées par `;` (l'équivalent écrit du PhysicsShapeGroup2D d'Unity) |
| **Tilemap Collider 2D** | Is Trigger, Used By Composite, Offset | Un collider par tuile pleine. Décoché, le Tilemap ne bloque plus rien. Ajoute un Tilemap s'il manque |

Tous envoient `OnCollisionEnter2D/Stay2D/Exit2D` et `OnTriggerEnter2D/Stay2D/Exit2D` aux scripts WarScript. Les tuiles, les composites, les Custom Collider 2D ainsi que les Edge et Polygon Collider 2D sont compris.

Ajouter un **Rigidbody 2D** à un objet sans collider lui ajoute un Box Collider 2D. Les nouveaux objets créés par le menu ou par glisser-déposer reçoivent aussi un Box Collider 2D.

## Anciens projets

**Collider 2D**, **Articulation 2D** et **Zone de forces 2D** (composants WarLike) ne sont plus proposés dans Add Component. Les objets qui les ont les gardent : ils s'affichent dans l'Inspector, sont enregistrés et simulés comme avant, et rien n'est converti. Un Tilemap sans Tilemap Collider 2D collisionne comme avant (une collision par tuile pleine).

## Vérifications

- `tests/unity-physics-2d-components.test.mjs` couvre :
  - formes ajustées au sprite ;
  - balle qui tombe sur un Box Collider 2D ;
  - trigger traversé, puis collision au sol ;
  - composite de blocs enfants, en Polygons et en Outlines ;
  - tuiles fusionnées par Tilemap Collider 2D + Composite, et Tilemap Collider 2D désactivé ;
  - Custom Collider 2D ;
  - Layer Mask ;
  - ancien Collider 2D inchangé ;
  - Add Component.
- `scripts/test-unity-physics-2d-components-browser.mjs` (Chromium) :
  - Éditeur : Add Component ajoute les six colliders, l'Inspector montre leurs réglages, et la vue Colliders dessine le composite et l'étagère.
  - Jeu exporté : `OnTriggerEnter2D("Zone")` puis `OnCollisionEnter2D("Sol")` arrivent. Des caisses se posent sur le composite, sur les tuiles fusionnées et sur l'étagère Custom ; une autre traverse un Tilemap Collider 2D désactivé.

## Limites connues

- Le solveur 2D de WarLike ne fait **pas tourner les corps** : les formes restent alignées sur les axes, même si le sprite est tourné (sauf Edge, Polygon et Custom, dont les points sont placés tels quels). Unity simule les rotations avec Box2D.
- Un seul collider par objet donne la forme du corps (Box, puis Circle, puis Capsule) ; pour en combiner plusieurs, utiliser un Composite Collider 2D.
- Dans un Composite Collider 2D, cercles et capsules entrent par leur boîte englobante. Un collider coché « Used By Composite » sans Composite Collider 2D sur son objet ou un parent ne collisionne pas.
- Pas de Physics Material 2D : friction et rebond se règlent sur le Rigidbody 2D.
