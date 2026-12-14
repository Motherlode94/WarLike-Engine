# Audit comparatif des 21 lots (EXC → CERT) — WarLike Engine / Godot

Document de travail. Aucun code modifié, aucune PR, aucun changement de `player.bundle.js`.

## Méthode et limites

- **Côté moteur** : relevé par recherche de mots-clés dans `js/` et lecture des docs (`docs/`). Les noms de fichiers cités existent ; un mot-clé absent ne prouve pas l'absence de la fonction sous un autre nom. Plusieurs fonctions ne sont qu'une « fondation » d'après leur propre doc.
- **Côté Godot** : issu de ma connaissance de Godot 4.x, **non revérifié en ligne** pour cet audit. À confirmer avant toute décision.
- **Mesures** : aucune mesure de performance ici. Les seules mesures existantes sont en rendu logiciel (`docs/rendering-performance-3d.md`).
- Règles appliquées : gel fonctionnel, WL-ENGINE-001 (outils génériques seulement), WL-GODOT-001 (ne pas recréer ce que Godot couvre), WL-SCOPE-001.

Verdicts : **ÉTENDRE** (une base existe), **GODOT** (déléguer au backend Godot, rien à écrire dans le moteur historique), **NOUVEAU** (rien d'équivalent trouvé, générique), **JEU** (règle de jeu, à écrire dans IRON DEFIANCE et non dans le moteur), **REPORTER**.

## Tableau

| Lot | Pri. | Existant dans le moteur | Côté Godot | Verdict proposé |
|---|---|---|---|---|
| EXC Excavations, tunnels | P0 | `gaia-terrain-cut.js` (coupe le long d'une courbe sur le heightfield, aperçu non destructif), `gaia-terrain-sculpt.js`, `gaia-excavation-core.md`. Un heightfield ne représente pas un tunnel (pas de surplomb). | Pas de tunnel natif ; CSG ou meshes à découper. | ÉTENDRE pour les tranchées ; les tunnels demandent un choix (mesh dédié ou volumes), à décider avant d'écrire. |
| NAV.3D Multiniveau, passages étroits | P0 | `nav-mesh-agent.js` + `pathfinding.js` (A* sur plan 2D x/profondeur), `NavMeshLink`, `NavMeshObstacle`, surfaces. Aucune notion d'étage trouvée. | NavigationServer3D, régions, liens, rayon d'agent. | GODOT pour le multiniveau réel. Côté moteur : seulement un diagnostic de passage étroit si besoin. |
| COVER Couverture géométrique | P0 | Rien trouvé (les occurrences de « cover » sont de l'UI). `HasLineOfSight` existe (`perception-queries`). | Rien de natif. | NOUVEAU générique (requête de points abrités à partir de colliders) ; la valeur tactique reste JEU. |
| LOC Postures, franchissement | P0 | Contrôleur de personnage Rapier (pente, marche, coyote). Pas de franchissement. | CharacterBody3D, AnimationTree. | JEU + GODOT. |
| IK Pieds et mains | P0 | `OnAnimatorIK`, `SetIKPosition/Rotation` documentés dans `animation-studio.md`. Squelette dans `skeletal-animation.js`. À vérifier : IK de pied sur terrain. | SkeletonIK3D / modifiers IK de 4.x. | ÉTENDRE (brancher l'IK existant sur la hauteur du sol) ; ne rien recréer côté Godot. |
| SYNC Animations synchronisées | P0 | Animator avancé, masques, couches, blend 2D. Pas de synchronisation entre personnages trouvée. | AnimationTree, pas de scène de duo natif. | NOUVEAU petit (point d'alignement partagé) ou JEU ; à cadrer. |
| AI.BT Behavior Trees, Blackboard, débogage | P0 | `behavior-tree.js` (20 lignes : séquence, sélecteur, inverseur, condition, action). **Pas de Blackboard** (0 fichier), pas d'éditeur, pas de débogage (doc : « fondation seulement »). | Pas de BT natif (addons). | ÉTENDRE : c'est le lot le plus clair. |
| AI.SENSOR Vision, ouïe | P0 | `perception-queries` : ligne de vue, cône de vue. Pas d'ouïe trouvée. | Aucun capteur natif. | ÉTENDRE (ouïe, mémoire de perception). |
| AI.GROUP Coordination, réservation de positions | P0 | `nav-group-formations.md`, `planGroupDestination`, créneaux de formation, prévisualisation. Doc : pas d'évitement réciproque, pas de cohésion en déplacement. | Évitement RVO dans NavigationAgent. | ÉTENDRE (réservation) + GODOT (évitement). |
| INTERACT Interactions objets/structures | P0 | `interaction-range.js`, `object-interaction-targeting.js`, requête AI.06. Le composant saisissable a été **retiré** (2 déc.) : l'interaction s'écrit en script. | Area3D, signaux. | Ne rien ajouter au moteur ; JEU en script. |
| ATTACH Attachements, transport | P0 | Parentage de la Hierarchy, articulations Rapier (charnière, rotule, fixe). Pas de transport dédié. | RemoteTransform3D, jointures. | Script (parentage) ; REPORTER le reste. |
| VEH.PHYS Véhicules | P0 | Véhicules « arcade » ; la doc Rapier dit explicitement qu'il n'y a **pas de suspension à roues** ni de véhicule physique. | VehicleBody3D natif. | GODOT. Ne pas écrire de physique de véhicule dans le moteur historique. |
| DAMAGE Dégâts, composants destructibles | P0 | Références de « health » dans l'UI et les assets seulement ; aucun système générique trouvé. | Rien de natif. | JEU. Un événement générique est possible, mais le périmètre doit être demandé. |
| BUILD Placement, construction modulaire | P1 | `placement-tool.md`, `game-build.js`, `gaia-city-builder.js`. | GridMap. | ÉTENDRE si besoin d'accrochage modulaire. |
| OCC Occupation, sièges | P1 | Rien de générique. | Rien de natif. | JEU. |
| INV Inventaires | P1 | Mentions éparses (`scene-contract`, `logic-sequences`). | Rien de natif. | JEU. |
| WORLD Persistance des modifications | P1 | Objets persistants entre scènes (`persistent-objects-autoload.md`), `script-api-save.js`, `game-save-outcomes.md`. Rien pour les modifs du terrain. | Resources/ConfigFile. | ÉTENDRE avec **WL-COMPAT-001** : pas de clé de sauvegarde modifiée sans migration versionnée. |
| WEATHER Météo, surfaces évolutives | P1 | `weather-overlay.js`, `scene-atmosphere`, `gaia-water`, océan. Surfaces évolutives : non trouvé. | Rien de natif. | ÉTENDRE (surfaces) ; reporter. |
| AUDIO Occlusion, propagation | P1 | `audio.js`, `audio-sources.js`, `audio-filters.js`, mixeur plat, mélange spatial (AUDIO.01/02). Pas d'occlusion. | Bus audio, pas d'occlusion native. | ÉTENDRE (filtre + ligne de vue existante). |
| PERF Grandes scènes | P0 | WebGL1, culling par frustum, instanciation `ANGLE_instanced_arrays`, niveaux de qualité. **Pas de LOD dynamique ni d'occlusion réelle.** Index spatial 3D (57 lignes), index de picking (ED.SC.06). | Occlusion culling, LOD, MultiMesh, WebGL2. | GODOT pour le rendu ; moteur historique : mesures sur vrai GPU d'abord. |
| CERT Certification Scene/Game/Export | P0 | `engine-certification-roadmap.md` (lots 02–20, 4 « en cours »), scripts de certification Chromium. | — | À faire en dernier, lot par lot, avec tests navigateur réels. |

## Lecture d'ensemble

1. **Les vrais trous génériques** (rien d'équivalent, dans le périmètre moteur) : Blackboard + débogage BT, ouïe, couverture, synchronisation d'animations, occlusion audio, tunnels.
2. **À déléguer à Godot** : navigation multiniveau, véhicules physiques, évitement, rendu et LOD. Les écrire dans le moteur historique contredirait WL-GODOT-001.
3. **Ce qui relève du jeu** : dégâts, occupation, inventaire, interactions, postures. Ces lots doivent vivre dans IRON DEFIANCE.
4. **Rien n'est mesuré** : aucune affirmation de performance ici n'est vérifiée sur GPU.

## Ordre de travail proposé (sous réserve de ton accord)

1. AI.BT (Blackboard, débogage) : P0, base existante, générique, testable sans navigateur.
2. AI.SENSOR (ouïe) puis AI.GROUP (réservation de positions).
3. COVER (requête générique) avec NAV.3D en diagnostic seulement.
4. IK (pieds sur terrain).
5. PERF : d'abord mesures sur GPU réel.
6. CERT après chaque lot.

## Questions ouvertes (décisions à toi)

- Les tunnels : mesh dédié, volumes, ou hors périmètre ?
- Les lots « JEU » vont-ils dans IRON DEFIANCE ou dans un module du moteur ?
- Autorisation de lever le gel fonctionnel pour AI.BT et les suivants ?
