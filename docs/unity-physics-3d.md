# Physique 3D d'Unity dans WarLike Engine

Depuis le 2 décembre 2026, la catégorie **Physics** d'Add Component (projets 3D) propose les composants d'Unity, simulés par Rapier (WASM) en Play et dans le jeu exporté. Chaque composant a les réglages de son équivalent Unity, sous ses noms anglais.

| Composant | Réglages | Ce qui se passe en Play |
| --- | --- | --- |
| **Box Collider** | Is Trigger, Center, Size (0 = taille de l'objet), Friction, Bounciness | Boîte de collision. Plusieurs colliders sur un objet forment un seul corps |
| **Sphere Collider** | Is Trigger, Center, Radius (0 = ajusté) | Sphère |
| **Capsule Collider** | Is Trigger, Center, Radius, Height, Direction X/Y/Z | Capsule orientée |
| **Mesh Collider** | Convex, Is Trigger | Les triangles du modèle GLB de l'objet, à sa taille ; enveloppe convexe si Convex est coché ou si l'objet a un Rigidbody (comme Unity, un Mesh Collider non convexe ne peut pas être dynamique) |
| **Wheel Collider** | Mass, Radius, Suspension Distance, Spring, Damper, Target Position, Forward/Sideways Stiffness, Motor/Brake Torque, Steer Angle | Roue à suspension d'un véhicule : les Wheel Colliders enfants d'un objet à Rigidbody en font une voiture (contrôleur de véhicule Rapier). L'objet de la roue suit sa Wheel Collider : il descend avec la suspension, braque et tourne sur son axe. Steer Angle positif tourne à droite, comme dans Unity |
| **Terrain Collider** | Friction, Bounciness | Collision du terrain (heightfield) ; décoché, le terrain ne bloque plus rien |
| **Character Controller** | Slope Limit, Step Offset, Skin Width, Min Move Distance, Center, Radius, Height, Detect Collisions | Capsule déplacée par `controller.Move` / `SimpleMove` (WarScript). Rayon et hauteur s'ajustent à l'objet quand on l'ajoute. Sur une pente plus raide que Slope Limit, le personnage glisse vers le bas (`isGrounded` faux pendant la glissade) |
| **Hinge Joint** | Connected Body, Anchor, Axis, Use Limits (Min/Max), Use Motor (Target Velocity, Force), Use Spring (Spring, Damper, Target Position), Enable Collision | Charnière ; sans Connected Body, l'objet est accroché au monde |
| **Fixed Joint** | Connected Body, Enable Collision | Soude deux corps |
| **Articulation Body** | Immovable, Mass, Joint Type (fixe, prismatique, révolute, sphérique), Anchor, Axis, limites, Drive (Target, Stiffness, Damping, Force Limit), Damping | Chaîne articulée en coordonnées réduites le long de la hiérarchie (articulations multibody de Rapier) ; le Drive est un ressort-amortisseur stable même très raide |
| **Cloth** | Résolution (sans modèle), bord fixé (haut, coins, gauche, aucun), Stretching/Bending Stiffness, Damping, Use Gravity, External/Random Acceleration, Friction, World Velocity Scale, collisions, couleur | Comme dans Unity, le tissu est le maillage de l'objet : les sommets de son modèle GLB (soudés, jusqu'à 4096) sont simulés et dessinés avec les triangles du modèle. Un objet sans modèle (cube, objet vide) reçoit une feuille régulière sur ses deux grandes faces. Collisions avec les Sphere et Capsule Colliders, frottement de Coulomb |

Ajouter un **Rigidbody** à un objet sans collider lui ajoute un Box Collider. Les messages `OnCollisionEnter/Stay/Exit` et `OnTriggerEnter/Stay/Exit` arrivent aux scripts WarScript de l'objet (API : [warscript.md](warscript.md), WS.27).

## Anciens projets

Les composants WarLike **Collider 3D** et **Articulation 3D** ne sont plus proposés dans Add Component, mais un objet qui les a les garde : ils s'affichent dans l'Inspector, sont enregistrés et simulés exactement comme avant. Rien n'est converti automatiquement. **Objet saisissable 3D** a été retiré (voir [physical-object-interaction-3d.md](physical-object-interaction-3d.md)).

## Vérifications

- `tests/unity-physics-components-3d.test.mjs` (Rapier WASM réel) : formes ajustées à l'objet ; chute et repos d'une sphère ; trigger traversé puis collision au sol ; Mesh Collider en triangles (une balle s'arrête sur la pente, pas sur la boîte englobante) ; Character Controller qui monte une marche de 0,19 m et s'arrête contre un mur, tient sur une pente de 20° et glisse sur une de 60° ; roues qui suivent la suspension, braquent et tournent ; tissu sur un maillage GLB ; moteur de charnière et Fixed Joint ; voiture à quatre Wheel Colliders ; bras articulé piloté à −60° ; tissu suspendu et drapé sur une sphère ; Add Component.
- `scripts/test-unity-physics-components-browser.mjs` (Chromium) : Add Component trouve et ajoute Character Controller, Box Collider, Wheel Collider et Cloth, l'Inspector montre leurs réglages ; puis, dans un jeu exporté, les scripts WarScript pilotent le Character Controller (marche puis mur, `CollisionFlags` 5), reçoivent `OnTriggerEnter("Zone")` et `OnCollisionEnter("Sol")`, font rouler la voiture (`SetMotorTorque`, `RPM`), la charnière, le bras articulé et le drapeau bougent, les roues affichées tournent et braquent (la voiture vire à droite), un personnage glisse sur une pente de 60°, et une bannière GLB de la bibliothèque est simulée sur ses 48 sommets.

## Limites connues

- **Cloth** : les sommets fixés sont choisis par bande (le haut, les deux coins du haut, le bord gauche), pas peints sommet par sommet comme dans l'éditeur de contraintes d'Unity ; un modèle accroché par un petit crochet peut donc pivoter autour de lui. Le tissu est dessiné dans sa couleur, sans la texture du modèle. Pas d'auto-collision. Un modèle de plus de 4096 sommets est refusé avec un avertissement (la feuille régulière le remplace).
- **Character Controller** : la montée de marche suit la méthode du contrôleur PhysX (monter, avancer, redescendre). Au bord d'une marche, la capsule reste posée sur l'arête au lieu de glisser.
- **Articulation Body** : le Drive est appliqué comme une force, recalculée à chaque pas (Rapier 0.21 n'expose pas de moteur sur les articulations multibody). Joint Type sphérique sans Drive.
- **Wheel Collider** : le modèle de friction est celui de Rapier, pas la courbe d'Unity.
- **Mesh Collider** : il faut que le modèle GLB de l'objet soit chargeable avant Play ; sinon un avertissement « Collision Rapier » est écrit dans la console et l’objet n’a pas de collision.
- Les composants fonctionnent avec la physique Rapier (réglage par défaut). Avec la physique intégrée (`physics3d: builtin`), seules les boîtes englobantes collisionnent.
