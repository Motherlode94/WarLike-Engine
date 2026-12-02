# Physique 2D d'Unity dans WarLike Engine

## Deux moteurs 2D

| Moteur | Projets | Ce qu'il fait |
| --- | --- | --- |
| **Rapier 2D** (Dimforge, WebAssembly) | tous les projets créés depuis le 2 décembre 2026 | Comme Box2D dans Unity : les corps **tournent** ; les polygones concaves sont de vrais polygones ; les Hinge, Fixed, Distance, Spring, Slider et Wheel Joint 2D sont de vraies articulations, avec moteurs et limites ; les plateformes à sens unique filtrent les contacts. Freeze Rotation empêche un corps de tourner : les personnages enregistrés sans ce réglage restent droits. |
| **Interne** (WarLike) | les projets enregistrés avant | Formes alignées sur les axes, sans rotation, comme avant. |

Le choix se fait dans les réglages du projet (fenêtre Blueprint › Réglages › « Moteur physique 2D »). Il est enregistré dans le projet et repris par le jeu exporté. Un ancien projet ne change de moteur que si tu le demandes, car ses objets se mettraient à tourner et à tomber autrement.

Avec Rapier 2D :
- Les positions restent en px, avec 64 px = 1 m, et l'axe y vers le bas. Les angles suivent la convention de WarLike (rotation positive = sens horaire à l'écran). Comme dans Unity, un Motor Speed positif de Hinge Joint 2D tourne dans le sens anti-horaire. La rotation est continue et compte les tours.
- Le Rigidbody 2D gagne Linear Damping, Angular Damping, Angular Velocity et Freeze Rotation.
- Les liaisons gagnent leurs réglages Unity : Hinge Joint 2D (Use Motor, Motor Speed, Maximum Motor Force, Use Limits, Lower/Upper Angle, Enable Collision), Slider Joint 2D (Maximum Motor Force), Wheel Joint 2D (moteur), Friction Joint 2D (Max Torque).
- `Move()` dans un script passe par le contrôleur cinématique de Rapier : il est arrêté par les murs, rotations comprises.

## Colliders 2D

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

- `tests/rapier-physics-2d.test.mjs` (Rapier 2D WASM réel), 12 tests :
  - caisse inclinée qui se remet à plat ;
  - Freeze Rotation ;
  - balle qui roule sur une rampe ;
  - polygone concave ;
  - trigger ;
  - Hinge avec moteur, limites et plusieurs tours ;
  - Slider et corde ;
  - plateforme à sens unique ;
  - Composite, Tilemap et Custom ;
  - `Move()` ;
  - téléportations et reconstruction ;
  - réglage des anciens projets.
- `scripts/test-rapier-2d-browser.mjs` (Chromium) :
  - l'éditeur joue la scène sur Rapier 2D, puis Stop la rétablit ;
  - un projet enregistré sans le réglage rouvre sur le moteur interne ;
  - le jeu exporté charge Rapier 2D depuis ses propres fichiers.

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

- Moteur interne seulement : les corps ne tournent pas, et un seul collider par objet donne la forme du corps. Avec Rapier 2D, tous les colliders d'un objet forment son corps.
- Rapier 2D : ses groupes de collision ont 16 bits, donc les layers 16 à 31 sont repliés sur 0 à 15. La Wheel Joint 2D est un ressort de suspension vers le corps relié, sans axe imposé. Les messages de contact ne concernent que les paires où au moins un corps bouge, comme dans Unity.
- Dans un Composite Collider 2D, cercles et capsules entrent par leur boîte englobante. Un collider coché « Used By Composite » sans Composite Collider 2D sur son objet ou un parent ne collisionne pas.
- Pas de Physics Material 2D : friction et rebond se règlent sur le Rigidbody 2D.
