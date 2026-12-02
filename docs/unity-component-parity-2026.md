# WarLike Add Component — Unity audit (20 novembre 2026)

La hiérarchie des catégories de Unity sert ici de référence **d'organisation**, pas d'affirmation de parité du moteur. WarLike n'affiche que les composants véritablement disponibles dans `componentChoices()` et son catalogue natif, et n'invente pas les packages Unity manquants.

## Ce qu'expose Unity

- **Animation** : `Animator`, composant legacy `Animation`; Animation Rigging et 2D Animation ajoutent des composants avec leurs packages. L'Animator relie un Controller, un Avatar et les options de Root Motion. Clips/Controller/Avatar sont des assets distincts.
- **Audio** : `Audio Source`, `Audio Listener`, `Audio Reverb Zone`, filtres `Chorus`, `Distortion`, `Echo`, `High Pass`, `Low Pass`, `Reverb`. Spatial Blend règle le son 2D/3D.
- **Constraints** : Aim, Look At, Parent, Position, Rotation, Scale.
- **Effects** : Particle System, Force Field, Line Renderer, Trail Renderer et autres effets selon pipeline/packages.
- **Event** : Event System, Event Trigger, Physics Raycaster 2D/3D.
- **Input** : Player Input, Player Input Manager, contrôles on-screen selon Input System.
- **Layout** : Canvas, Canvas Scaler, Canvas Group, Canvas Renderer, RectTransform, Layout Element, Content Size Fitter et groupes de layout.
- **Mesh** : Mesh Filter, Mesh Renderer, Skinned Mesh Renderer, Text Mesh.
- **Navigation** : NavMesh Agent, Obstacle, Link, Surface et Modifier selon AI Navigation.
- **Physics 2D** : Rigidbody 2D ; Box, Circle, Capsule, Polygon, Edge, Composite, Tilemap et autres colliders ; joints ; Effectors 2D et Constant Force 2D.
- **Physics** : Rigidbody, Character Controller, Articulation Body, Cloth, Constant Force ; Box, Sphere, Capsule, Mesh, Wheel, Terrain Colliders ; Fixed/Hinge/Spring/Character/Configurable joints.
- **Playables** : Playable Director.
- **Rendering** : Camera, Light, Skybox, Volume, probes, LOD, Sorting Group, Sprite Renderer/Mask ; entrées supplémentaires selon pipeline.
- **Scripts** : composants C# compilés dans le projet et les packages, non une liste de faux scripts préinstallés.
- **Tilemap** : Grid, Tilemap, Tilemap Renderer et outils selon packages.
- **UI Toolkit** : UI Document, Panel Event Handler et Panel Raycaster selon package/version.
- **UI** : éléments UGUI tels que Button, Image, Toggle, Slider, ScrollRect, Dropdown, Mask, Shadow/Outline ; TextMeshPro dépend des packages.
- **Video** : Video Player.
- **Visual Effects** : Visual Effect, en présence du VFX Graph.
- Les catégories de packages **AI, Cinemachine, XR, Netcode** etc. ne sont affichées que lorsqu'ils sont installés.

## Écart réel avec WarLike, à ne pas masquer

| Famille | Disponible dans WarLike (exemples) | Manque avant parité |
|---|---|---|
| Animation | Animator Graph, Sprite Animation 2D, rigs GLB | Animator Controller asset autonome ; équivalent complet de l'Animation legacy et Animation Rigging |
| Audio | Audio Source spatial | Listener/Reverb Zones/filtres Unity distincts et pleinement configurables |
| Physics 3D | Box/Sphere/Capsule/Mesh/Wheel/Terrain Collider, Character Controller, Rigidbody, Hinge/Fixed/Spring/Character/Configurable Joint, Articulation Body, Cloth, Constant Force (Rapier) | Physic Material comme asset partagé ; Cloth limité aux Sphere/Capsule Colliders, sans peau GLB (voir `unity-physics-3d.md`) |
| Physics 2D | Box/Circle/Capsule/Composite/Custom/Tilemap/Edge/Polygon Collider 2D, Rigidbody 2D, joints et effectors 2D d'Unity | rotation des corps (solveur aligné sur les axes), Physics Material 2D (voir `unity-physics-2d.md`) |
| Navigation | Agents, comportement IA | équivalence de toute la chaîne de baking NavMesh et modifiers |
| Rendering | Camera, Light, probes, Sprite Renderer | détails de chaque SRP, Volume et outils avancés |
| UI / Video | structures Canvas/Element partielles | UGUI/UI Toolkit fonctionnels au complet, Video Player |
| Scripts | JavaScript/TypeScript, WarScript, pont C# limité | cycle MonoBehaviour et compilateur/export Web C# équivalents à Unity |

## Lot de rattrapage Engine + Editor (29 novembre 2026)

Comparaison refaite avec les menus **Component** et **GameObject / Edit** de Unity 6000.6. Écarts corrigés dans ce lot :

| Module | Écart constaté | Correction | Runtime |
|---|---|---|---|
| Engine · Constraints | 5 contraintes sur 6 : **Aim Constraint** absent | `aimConstraint` : axe local visé (avant, arrière, droite, gauche), poids, décalage, lacet et tangage verrouillables, vitesse max | Play 2D/3D + export (`unity-standard-components.js`) |
| Engine · Physics 2D | **Area Effector 2D** absent (4 effectors sur 5) | `areaEffector2d` : angle, magnitude, variation, angle global/local, drag | solveur 2D natif |
| Engine · Physics 2D | **Distance Joint 2D** et **Spring Joint 2D** absents (7 joints sur 9) | `distanceJoint2d` (tige, ou corde avec Max Distance Only), `springJoint2d` (fréquence, amortissement) | solveur 2D natif |
| Editor · GameObject > Light | Directional Light existait dans les scènes mais pas dans le menu | entrée **Directional Light** (3D), format `lightType:'directional'` existant | — |
| Editor · GameObject > UI | Toggle, Slider, Dropdown, Input Field, Scroll View n'existaient que via Add Component | 5 entrées de création (enfant du Canvas, composant de contrôle existant) | overlay UI existant |
| Editor · GameObject | **Create Empty Parent** absent | « Créer un parent vide » · `Ctrl+Shift+G` (menu et clic droit Hierarchy) | — |
| Editor · Edit | Invert Selection absent ; Select Children seulement au clic droit | « Inverser la sélection » `Ctrl+I`, « Sélectionner les enfants » `Shift+C`, « Désélectionner tout » `Shift+D` | — |

Limites réelles, à ne pas masquer :

- **Aim Constraint** : pas de World Up Vector ni de roulis ; le tangage n'est appliqué qu'en 3D pour les axes avant/arrière. Une seule source (Unity accepte une liste pondérée).
- **Joints 2D** : comme les autres joints de ce solveur, les corps ne tournent pas ; pas d'ancres décalées ni de Break Force.
- **Area Effector 2D** : pas d'Angular Drag ni de Force Target (collider / rigidbody).
- **Directional Light** : le rendu n'utilise qu'une lumière directionnelle active à la fois (la première) ; en ajouter une seconde ne cumule pas l'éclairage.
- Toujours absents du menu GameObject : Capsule et Quad (pas de primitive native), Area Light, Image / Raw Image, Event System, « Set as First / Last Sibling » et « Toggle Active State » (pas d'état actif distinct du rendu en Play dans le format de scène actuel).

Validation exécutée : `npm test` (2075 tests après rebase sur main), `npm run typecheck`, `npm run build:runtime`, `tests/unity-parity-engine-editor.test.mjs`, et `npm run test:parity:browser` sous Chrome (SwiftShader) sur un ancien projet et un nouveau projet, en 2D et en 3D : création par les menus réels, raccourcis, Inspector, Play/Stop, sauvegarde et réouverture, objets préexistants et données inconnues inchangés, aucune erreur de page. **Non validé** : Firefox / Edge, jeu exporté en ZIP avec ces nouveaux composants, matériel GPU réel.

### Lot 2 (même jour) : primitives, Image, état actif

| Module | Écart constaté | Correction |
|---|---|---|
| Engine · rendu 3D | pas de primitive **Capsule** ni **Quad** | maillages natifs dans `viewport-3d.js` (`capsuleVerts`, `quadVerts`), assets `primitive-capsule` / `primitive-quad` |
| Editor · GameObject > 3D Object | Capsule et Quad absents | Capsule 1 × 2 × 1 m avec Collider 3D capsule ; Quad 1 × 1 m sans collision |
| Editor · GameObject > UI | Image absent | **Image** : rectangle blanc 100 × 100 (même graphique que Panel, comme une Image Unity sans sprite) |
| Editor · état actif | `enabled` (SetActive des scripts, `active` du contrat de scène) n'était pas éditable | **Activer / désactiver** `Alt+Shift+A` (menu GameObject et clic droit), case **Actif** dans l'Inspector, ligne grisée dans la Hierarchy |

Limites réelles :

- Un objet inactif reste dessiné dans la vue Scène hors Play, en 2D comme en 3D (Unity le masque) ; il n'est retiré qu'en Play. *(Une version précédente de cette note affirmait à tort qu'il disparaissait en 3D.)*
- L'héritage par les enfants est traité dans le lot 3 ci-dessous.
- **Quad** : face unique sans épaisseur, visible des deux côtés (pas de culling) ; pas de Mesh Collider. **Image** : pas de sprite source ni de Raw Image.
- **Event System** non ajouté : l'overlay UI de WarLike route déjà les événements sans ce composant ; l'ajouter aurait créé un composant sans runtime.
- Non validé : Firefox / Edge, export ZIP avec ces primitives.

Validation : `tests/unity-parity-lot2.test.mjs`, `npm test`, `npm run typecheck`, et `npm run test:parity:browser` étendu (création par les menus réels, rendu WebGL sans erreur, raccourci, Inspector, Play/Stop, sauvegarde et réouverture sur anciens et nouveaux projets 2D et 3D).

### Lot 3 (même jour) : `activeInHierarchy`

- **`js/core/active-hierarchy.js`** : en Play et dans le jeu exporté, les descendants d'un GameObject inactif sont désactivés par le même drapeau `enabled` que tous les systèmes testent déjà, avec le marqueur d'exécution `_inactiveByParent`. Réactiver le parent rend exactement les enfants qu'il avait coupés ; un enfant inactif par lui-même le reste. Synchronisé au démarrage de Play puis à chaque frame (retour immédiat s'il n'y a aucun objet inactif).
- **Scripts** : `gameObject.activeSelf` rend l'état propre de l'objet, `gameObject.activeInHierarchy` l'état effectif ; `SetActive` modifie l'état propre (WarScript et JavaScript).
- **Editor** : toute la branche sous un objet inactif est grisée dans la Hierarchy. Les données d'édition ne sont jamais modifiées par l'héritage (aucun champ ajouté à la sauvegarde).
- **Audit** : deux boucles ignoraient le drapeau et sont corrigées, les ennemis du gameplay 2D historique (`gameplay.js`) et les cibles Hero Forge (`superhero-runtime.js`).

Limites réelles : l'audit a porté sur les boucles de jeu principales, pas sur les 40 modules de genre (vie, entreprise, modes de jeu…) ; en LAN les marqueurs `_…` ne sont pas transmis, l'invité recalcule l'héritage à partir de l'état reçu ; pas de callbacks `OnEnable` / `OnDisable` déclenchés par l'héritage.

### Lot 4 (même jour) : glisser-déposer, d'après le manuel Unity

Références lues pour ce lot : [Manage GameObjects in the Hierarchy window (6000.6)](https://docs.unity3d.com/6000.6/Documentation/Manual/Hierarchy.html) et [Create prefabs](https://docs.unity3d.com/Manual/CreatingPrefabs.html).

| Geste décrit par le manuel Unity | État WarLike avant | Après ce lot |
|---|---|---|
| Glisser un GameObject sur un autre dans la Hierarchy (parent) ; entre deux lignes (frère) ; dans le vide (racine) | présent (`editor-hierarchy-drop.js`) | inchangé |
| Glisser un prefab du Project vers la Hierarchy ou la Scène | présent (`prefab-drag-drop.js`) | inchangé |
| Glisser un objet vers un champ de référence de l'Inspector | présent (`object-reference-drag-drop.js`) | inchangé |
| Glisser un script ou un Blueprint sur un objet | présent (`editor-behavior-drag-drop.js`) | inchangé |
| Glisser un asset du Project vers la **Scène** | présent (2D et 3D) | inchangé |
| Glisser un asset du Project vers la **Hierarchy** | **absent** | ajouté : objet créé au pivot de la vue Scène, enfant de la ligne visée (`js/ui/asset-hierarchy-drop.js`) |
| Glisser un GameObject de la Hierarchy vers le **Project** pour créer un prefab, l'original devenant une instance | **absent** (bouton d'Inspector seulement) | ajouté, même commande que le bouton (`createLinkedPrefab`) |
| Clic droit > **Set as first sibling / Set as last sibling** (objets ayant un parent) | **absent** | ajouté : « Placer en premier / dernier frère » (`js/core/editor-sibling-order.js`) |

Limites réelles : pas de remplacement d'un prefab existant en déposant un objet dessus (avec dialogue de confirmation), pas de « default parent », pas de glisser d'un matériau sur un objet de la scène, pas de réordonnancement des composants par glisser dans l'Inspector. Validé sous Chrome avec de vrais événements de glisser HTML5 (anciens et nouveaux projets, 2D et 3D) ; non validé sur Firefox, Edge ni écran tactile.

### Lot 5 (même jour) : Animator et UI, d'après le manuel Unity

Références lues : [Animation State (class-State)](https://docs.unity.com/en-us/engine/6000.0/manual/animation-section/animation-mecanim/animation-animator-controller/animation-state-machines/class-state), [uGUI · Transition Options](https://docs.unity3d.com/Packages/com.unity.ugui@1.0/manual/script-SelectableTransition.html), [uGUI · Selectable](https://docs.unity3d.com/Packages/com.unity.ugui@1.0/manual/script-Selectable.html).

**Animator** (`js/core/animator-graph.js`, éditeur d'états dans `creative-studios.js`)

| Propriété Unity | Avant | Après |
|---|---|---|
| State · Speed + Parameter | vitesse fixe | `speedParameter` : la vitesse de l'état est multipliée par un paramètre (0 met l'état en pause) |
| State · Motion Time + Parameter | absent | `timeParameter` : un paramètre 0–1 pilote directement la pose |
| State · Cycle Offset (+ Parameter) | absent | `cycleOffset`, `cycleOffsetParameter` : décale le temps de l'état, sans effet sur Motion Time |
| Animator.speed | absent | `graph.speed` (0 à 10), champ « Animator · Speed » |
| API script | Play, SetFloat/Integer/Bool, SetTrigger/ResetTrigger | + `CrossFade`, `GetFloat/GetInteger/GetBool`, `IsName`, `GetNormalizedTime`, `IsInTransition`, `SetSpeed/GetSpeed` |

Limites : Write Defaults n'est pas implémenté (Mirror et Foot IK : voir le lot 9) ; dans les scripts JavaScript isolés (worker), seules les commandes `CrossFade` et `SetSpeed` sont disponibles, les lectures (`Get…`, `IsName`) existent en WarScript et dans les scripts JavaScript du fil principal.

**UI** (`js/core/ui-layout-components.js`, `js/core/ui-game-overlay.js`, Inspector `ui-components-inspector.js`)

| Composant Unity | Avant | Après |
|---|---|---|
| Text · Font Size, Font Style, Alignment, Overflow | 15 px semi-gras centré, fixe | éditables ; un élément sans ces champs garde exactement l'ancien rendu |
| Button · Transition = Color Tint (Normal, Highlighted, Pressed, Disabled, Fade Duration) | opacité réduite si désactivé | états colorés avec fondu ; « None » conserve l'ancien rendu |
| Toggle Group (+ Allow Switch Off) | absent | composant `toggleGroup` ; chaque Toggle choisit son groupe (`groupId`, glisser-déposer depuis la Hierarchy) |
| Image · Source Image, Simple / Filled, Fill Amount, Preserve Aspect | type « futur runtime » | rendu réel à partir d'un asset 2D de la bibliothèque |
| Bouton créé par le menu | texte blanc sur fond blanc (illisible) | valeurs par défaut Unity : fond blanc, texte sombre, Color Tint |
| Vue Jeu de l'éditeur | les thèmes de l'éditeur recoloraient les boutons du jeu | l'UI du jeu garde ses couleurs, comme dans le jeu exporté |

Limites : pas de Sprite Swap ni d'Animation comme transition, pas de Selected Color ni de Color Multiplier, pas de navigation clavier configurable, Image sans Sliced / Tiled ni remplissage radial, pas de Raw Image ni de Scrollbar autonome ; la police reste celle du système.

Validation : `tests/animator-unity-state.test.mjs`, `tests/ui-unity-controls.test.mjs`, suite complète, typecheck, et test navigateur (Toggle Group, style du Text et Color Tint vérifiés dans le jeu en Play, anciens et nouveaux projets 2D et 3D). L'éditeur d'états de l'Animator n'a pas été rejoué en navigateur dans ce lot.

### Import de scène (.json) : plus de perte de composants (29 novembre 2026)

`importScene` reconstruisait chaque objet champ par champ et **perdait en silence** tout composant ajouté après son écriture : Constraints, contrôles et layouts UI, joints et effectors 2D, filtres audio, LOD Group, Video Player… ainsi que l'état actif. `js/core/component-import.js` reporte maintenant les données de tout composant **déclaré dans le registre** (JSON simple, taille bornée, jamais de clé arbitraire). Les sauvegardes du Hub n'étaient pas concernées. Limite : un composant inconnu du registre reste écarté par cet import, comme avant.

### Lot 6 (29 novembre 2026) : petits écarts

| Écart | Correction |
|---|---|
| Un objet inactif restait dessiné dans la vue Scène | Hors Play, un objet inactif et ses enfants ne sont plus dessinés ni cliquables en 2D et en 3D, sauf s'ils sont sélectionnés (`editorHiddenInactiveIds`). Ils restent dans la Hierarchy, grisés. |
| Pas d'instruction Blueprint pour jouer un son | **playSound** (« Jouer un son ») : sons synthétisés (`horn`, `alarm`, `jump`, `error` ajoutés) et sons enregistrés existants. Le klaxon de WARLIKE ONE l'utilise. |
| UI · Scrollbar | composant `uiScrollbar` (Value, Size, Number Of Steps, Direction, variable et signal) |
| UI · Raw Image | type `rawImage` : texture par fichier du projet, image intégrée ou adresse `https` |
| UI · Sprite Swap | Transition du Button : Highlighted / Pressed / Disabled Sprite ; un Button peut aussi avoir une Source Image |
| UI · Event System et navigation clavier | composant `eventSystem` : First Selected, flèches vers le contrôle le plus proche, Entrée / Espace pour activer. Sans Event System, rien ne change pour les jeux existants. |
| Glisser un matériau sur un objet | un document Material du Project se glisse sur une ligne de la Hierarchy, la vue Scène ou l'Inspector : couleur, rugosité, métal |
| Réordonner les composants | glisser l'en-tête d'un composant sur un autre dans l'Inspector (liste `inspectorOrder` existante) |
| Remplacer un prefab | glisser un GameObject sur un prefab enregistré du Project, avec confirmation ; l'objet devient son instance |

Limites réelles : les autres instances d'un prefab remplacé ne sont pas mises à jour automatiquement ; la Scrollbar n'est pas reliée à un Scroll Rect ; l'Event System ne gère pas la manette ni une navigation explicite par contrôle ; un matériau n'applique pas de texture. **Animator · Mirror et Foot IK ne sont pas faits** : ils demandent de modifier le calcul des poses sur les rigs humanoïdes, ce qui doit être validé visuellement sur un vrai rendu.

Validation : `tests/small-gaps-lot.test.mjs`, suite complète, et parcours réel sous Chrome (matériau glissé, ordre des composants à la souris, prefab créé puis remplacé, navigation clavier, Scrollbar, son).

## Rotations et regards

Unity expose `Transform.rotation` en quaternion et `Transform.eulerAngles` comme représentation éditable en degrés X/Y/Z. Il ne faut pas confondre le contrôle d'orientation du GameObject, le regard de la caméra, le mouvement du joueur et le regard d'un squelette (IK).

WarLike PR #129 ajoute dans le **Contrôleur de personnage 3D** : Camera, Movement, Locked et `turnSpeed` (degrés/s). Cela ne prétend **pas** implémenter LookAt/aim IK du visage, rotation verticale des os ni un système complet de contraintes. Ceux-ci devront être ajoutés comme composants testés, avec Play/Export.

## Références officielles Unity

- https://docs.unity3d.com/cn/2021.3/Manual/QuaternionAndEulerRotationsInUnity.html
- https://docs.unity3d.com/6000.0/ScriptReference/Transform-rotation.html
- https://docs.unity3d.com/6000.0/ScriptReference/Rigidbody.html
- https://docs.unity3d.com/6000.0/ScriptReference/AudioSource.html
- https://docs.unity3d.com/6000.0/ScriptReference/Animator.html

**Règle de développement :** ne jamais afficher un composant Unity dans WarLike à moins de disposer d'une implémentation réelle ou d'indiquer explicitement son caractère expérimental/non exportable.

## Lot 7 — Prefabs imbriqués et variantes : structure

Référence : Unity 6000.6, manuel « Nested Prefabs », « Prefab Variants », « Instance overrides », « Unpack Prefab instances ».

Déjà présent avant ce lot : prefabs imbriqués liés (emplacement `nested`), variantes et variantes de variantes, overrides de propriétés, Appliquer / Rétablir les propriétés.

Ajouté (`js/core/prefab-structure.js`, panneau Prefab de l’Inspector, sur la racine d’une instance) :

| Unity | WarLike |
| --- | --- |
| Overrides : Added GameObject / Removed GameObject | Ligne « Structure » : enfants ajoutés, enfants supprimés, prefabs placés dessous |
| Apply All (structure) | « Appliquer la structure au prefab » : écrit dans le prefab de l’instance (base ou variante), puis met à jour les autres instances de la scène ouverte, celles des variantes et celles des prefabs qui l’imbriquent |
| Revert Removed GameObject | « Restaurer les enfants supprimés » |
| Unpack | « Dissocier (Unpack) » : les prefabs imbriqués restent liés |
| Unpack Completely | « Dissocier complètement » |

Format : la bibliothèque `warlike.prefabs.library.v1` reste en version 4. Un prefab ou une variante peut porter deux listes facultatives, `addedNodes` et `removedNodes`, appliquées à la lecture. Une bibliothèque sans ces listes se lit exactement comme avant ; les nœuds d’origine ne sont jamais réécrits. Une écriture qui rendrait invalide un prefab valide est refusée. Les overrides de variantes visant un enfant supprimé sont retirés au lieu de casser la variante.

Garde-fous : un objet ajouté par l’utilisateur sous un enfant supprimé n’est jamais effacé, il remonte d’un niveau. Un enfant supprimé volontairement dans une instance ne revient pas quand le prefab gagne un autre enfant.

Limites :

- Pas de Prefab Mode (édition isolée du prefab).
- La mise à jour ne touche que la scène ouverte. Dans une autre scène ou un autre projet, les instances gardent leur ancienne structure jusqu’à recréation.
- Annuler (Ctrl+Z) rétablit la scène mais pas la bibliothèque : après annulation, l’instance diffère du prefab jusqu’à Rétablir (Ctrl+Y) ou une nouvelle application.
- Un autre prefab déposé sous une instance n’est pas appliqué comme emplacement imbriqué par ce bouton : utiliser « Enregistrer cette hiérarchie comme nouveau prefab ».
- Une instance antérieure au remplacement de son prefab est signalée et laissée intacte.
- Vérifié : tests Node (`tests/prefab-structure.test.mjs`) et Chrome en rendu logiciel, projets neufs 2D et 3D. Non vérifié : Firefox, Edge, GPU réel, ZIP exporté, projet réel ancien contenant déjà des prefabs.

## Lot 8 — Composants Engine + Editor : Particle System, ombres, Text Mesh, Halo (29 novembre 2026)

Référence : Unity 6000.6, menu Component (Effects, Mesh, Rendering, UI › Effects) et menu GameObject.

| Composant | Engine (Play, export) | Editor |
| --- | --- | --- |
| **Particle System** (`particleSystem`) | Duration, Looping, Start Delay, Start Lifetime / Speed / Size / Color, Gravity Modifier, Max Particles, Rate over Time, Burst, Shape Cone ou Sphere, couleur finale, taille sur la durée de vie, fondu, collision. 2D et 3D. | Add Component › Effects ; GameObject › Effects › Particle System ; case « Aperçu dans l’éditeur » |
| **Mesh Renderer · Shadows** (`meshShadows`) | Cast Shadows On / Off / Shadows Only, Receive Shadows. 3D. | Add Component › Rendering |
| **Shadow** et **Outline** UI (`uiShadow`, `uiOutline`) | Effect Color, Alpha, Distance sur Text, Image, Panel, Button | Add Component › UI |
| **Text Mesh** (`textMesh`) | Texte dans le monde : Character Size, Color, Anchor, Alignment, Font Style, Line Spacing. En 3D il tourne avec l’objet et passe derrière les décors ; en 2D il est dessiné dans la scène. | Add Component › Mesh ; GameObject › 3D Object / 2D Object › Text Mesh |
| **Halo** (`halo`) | Lueur autour de l’objet : Color, Size, intensité. 2D et 3D. | Add Component › Effects ; GameObject › Effects › Halo |

Déjà présent, donc non ajouté : Canvas Scaler (réglages `scaleMode`, `referenceResolution`, `matchWidthOrHeight` du Canvas).

Compatibilité : aucun format existant ne change. L’ancien réglage `castShadows:false` d’un objet garde son effet. L’« Émetteur FX » reste disponible, sous ce nom, à côté du Particle System.

Limites :

- **Particle System** : s’appuie sur les particules FX du moteur. Start Speed, Size et Lifetime sont des moyennes (le moteur les fait varier), le cône 3D s’ouvre dans le plan du sol avec une part verticale aléatoire, et il n’y a ni textures de particules, ni sous-émetteurs, ni courbes libres, ni Simulation Space. Play On Awake décoché : le système attend qu’un script mette `particleSystem.playing` à vrai ; pas d’instruction Blueprint dédiée.
- **Receive Shadows décoché** : l’objet n’est plus instancié avec les autres (un appel de dessin par objet).
- **Text Mesh** : police du système, pas de choix de fonte ni de texte riche ; vu de dos, le texte apparaît en miroir (comme dans Unity) ; il ne projette pas d’ombre. Un texte par contenu distinct occupe une texture.
- **Shadow / Outline** : la distance n’est pas mise à l’échelle par le Canvas Scaler ; l’Outline d’une image est approché par quatre ombres.
- **Halo** : disque lumineux additif, sans occlusion douce.
- Vérifié : `tests/unity-components-lot8.test.mjs`, et Chrome en rendu logiciel sur des projets neufs 2D et 3D (création, Inspector, aperçu, Play, Stop qui restaure la scène, comparaison d’images pour les trois réglages d’ombre). Non vérifié : Firefox, Edge, GPU réel, ZIP exporté contenant ces composants, projet ancien réel.

### Lot 8, approfondissement (même jour)

| Sujet | Ajout |
| --- | --- |
| Particle System · valeurs | Start Lifetime, Speed et Size sont exacts ; un champ « max aléatoire » donne l’équivalent de *Random Between Two Constants*. |
| Particle System · Shape | Cone, Sphere, Circle, Box, Edge ; Radius, Emit from Shell, dimensions de la Box. En 2D la direction suit la rotation de l’objet ; en 3D l’axe est Up, Forward ou Down et suit son orientation. |
| Particle System · Emission | Bursts datés « temps:nombre ; … » à chaque cycle, Rate over Distance (traînée d’un objet qui bouge). |
| Particle System · simulation | Simulation Space World ou Local, Prewarm, Drag. |
| Particle System · pilotage | Blueprint : « Particle System · Play », « Stop », « Emit (nombre) ». Ces commandes ne modifient jamais les données de l’objet. |
| Shadow / Outline UI | La distance suit maintenant l’échelle du Canvas Scaler. |
| Text Mesh | Choix de police : Sans Serif, Serif, Monospace, Arrondie. |
| Receive Shadows décoché | Ces objets sont de nouveau instanciés, dans un lot séparé. |

Compatibilité : les Particle System créés avant cet approfondissement n’ont pas les nouveaux champs ; ils prennent les valeurs par défaut. Deux écarts volontaires par rapport au premier jet du lot 8 : les valeurs Start sont maintenant exactes (elles étaient des moyennes), et un émetteur 2D tourné oriente son cône.

Limites restantes :

- Particle System : pas de textures de particules, de sous-émetteurs, de courbes libres, de Start Rotation ni de modules Noise / Trails / Lights. L’axe Forward en 3D est vérifié par calcul contre le sens « devant » du moteur, pas à l’œil.
- Play, Stop et Emit existent en Blueprint et, depuis l’extension RTS, en script : `Particles.Play()`, `Particles.Stop()`, `Particles.Emit(n)` (WarScript, JavaScript, TypeScript).
- Text Mesh : polices du système de l’appareil (le rendu varie d’une machine à l’autre) ; pas de texte riche.

## Lot 9 — Animator : Mirror et Foot IK (30 novembre 2026)

Référence : [Animation State (class-State)](https://docs.unity.com/en-us/engine/6000.0/manual/animation-section/animation-mecanim/animation-animator-controller/animation-state-machines/class-state). Les deux propriétés se règlent par état, dans l'éditeur d'états de l'Animator, sous Cycle Offset.

| Propriété Unity | Dans WarLike |
|---|---|
| State · Mirror | `mirror` : l'état joue son animation inversée gauche ↔ droite. |
| State · Mirror · Parameter | `mirrorParameter` : quand un paramètre est nommé, lui seul décide (vrai, ou nombre différent de 0). |
| State · Foot IK | `footIK` : les pieds se posent sur le sol réellement présent sous eux. |

**Mirror (3D, squelette).** La pose est réfléchie par rapport au plan qui coupe le personnage en deux (x = 0 du modèle) : chaque os reçoit le mouvement réfléchi de son vis-à-vis (bras gauche ↔ bras droit ; un os central se réfléchit lui-même). Le calcul se fait sur le passage « pose de repos → pose animée » dans l'espace du modèle, donc il ne dépend pas de la façon dont les axes de chaque os ont été orientés. Les paires viennent des noms (`LeftArm`/`RightArm`, `thigh_l`/`thigh_r`, `L_Hand`/`R_Hand`, `Arm.L`/`Arm.R`…), complétées par l'avatar humanoïde de l'objet s'il en a un. Pendant un fondu, chaque état garde son côté : l'ancien reste inversé pendant qu'il s'efface.

**Mirror (2D).** Le sprite est retourné horizontalement tant que l'état est joué, par-dessus le retournement propre à l'objet (`flipX`), sans y toucher.

**Foot IK (3D, personnage humanoïde).** Dans cet état, chaque pied garde la hauteur que lui donne l'animation, mais mesurée depuis le sol qui se trouve vraiment sous lui (une marche, un trottoir, une pente, jusqu'à 50 cm au-dessus ou au-dessous du niveau du personnage) ; il ne passe jamais sous ce sol. Le genou plie pour suivre (IK à deux os déjà présente dans le moteur) et le pied garde l'orientation donnée par l'animation. Sur un sol plat, avec une animation propre, rien ne change. Le poids suit le fondu entre états. Les jambes viennent de l'avatar humanoïde de l'objet, sinon elles sont trouvées par les noms d'os. Une contrainte IK réglée par l'auteur sur un pied (Skeletal Studio) garde le dernier mot : Foot IK ne touche pas cette jambe.

Compatibilité : rien n'est écrit tant que les cases sont décochées ; un graphe fait avant ce lot produit exactement les mêmes images (aucune clé ajoutée à ses états ni à ses poses).

Différence avec Unity, à connaître : chez Unity, Foot IK ramène les pieds vers les positions prévues par l'animation d'origine après un transfert sur un autre squelette. Ici, les animations transférées ne gardent pas ces positions ; Foot IK corrige donc par rapport au sol réel. L'effet recherché est le même (pieds qui ne flottent pas et ne s'enfoncent pas), le moyen est différent.

Limites réelles :

- Mirror suppose un squelette dont la pose de repos est symétrique ; sur un squelette dissymétrique le résultat est approximatif. Les couches d'animation (override, additive) ne sont pas inversées. Le root motion n'est pas inversé.
- Foot IK demande une chaîne directe cuisse → tibia → pied ; avec un os intermédiaire, la jambe est laissée telle quelle. Le bassin n'est pas abaissé : si le sol sous un pied est plus bas que la jambe tendue ne peut atteindre, le pied reste en l'air. Les orteils ne sont pas alignés sur la pente.
- Foot IK ne s'applique pas à l'aperçu d'un clip dans le Skeletal Studio, seulement à la pose de l'Animator.
- Non vérifié : Edge réel, Firefox, Safari, GPU réel ; Foot IK sur un terrain en relief (seulement sur des blocs posés) ; Mirror et Foot IK dans un jeu exporté (le code est le même, l'export n'a pas été rejoué pour ce lot).

Vérification :

- Tests : `tests/animator-mirror-footik.test.mjs` (maths de Mirror sur un squelette dont les côtés ont des axes différents, noms d'os, états, paramètre, fondus et interruption, sprite 2D, Foot IK sur une marche, sous le sol, hors de portée, objet tourné, graphe ancien inchangé).
- Chrome, vrai personnage (mannequin Quaternius du moteur, 67 os dont 58 appariés gauche ↔ droite) : sur cinq animations, la pose inversée se superpose à la réflexion de la pose d'origine à moins d'un millionième de mètre ; en jeu, les deux mains échangent bien leur place ; Stop restaure la scène. Captures regardées.
- Chrome, Foot IK sur ce personnage : deux personnages, chacun le pied gauche au-dessus d'un bloc de 18 cm. Sans la case, la cheville reste à 9,8 cm, donc dans le bloc ; avec la case, elle monte à 27,8 cm, le genou plie, le pied droit et le bassin ne bougent pas.
- Chrome, projet 2D : trois sprites à image dissymétrique (sans Mirror, Mirror, Mirror + `flipX`) ; dans l'éditeur rien n'est retourné par Mirror, en jeu le deuxième est retourné et le troisième revient à l'endroit, `flipX` n'est pas modifié, Stop restaure.

### Correction livrée avec ce lot : zéro signé dans la hiérarchie 3D

Le test « Stop restaure la scène » avait échoué une fois sur `-0` au lieu de `0`. Cause établie et reproduite dans Chrome : le calcul de hiérarchie 3D écrivait des zéros négatifs dans les objets enfants (rotation et cases de matrice). Stop relit la scène depuis sa copie de sécurité, où le signe d'un zéro n'existe pas, puis l'image suivante de l'éditeur réécrivait `-0` : une comparaison stricte faite entre les deux voyait une différence, sans que rien ne change à l'écran. La hiérarchie n'écrit plus que des zéros positifs (`js/core/scene-graph-v2.js`), ce qui rend la scène identique avant Play, juste après Stop et à l'image suivante. Test : `tests/hierarchy-signed-zero.test.mjs` (échoue sur l'ancien code). Aucun format ne change ; une valeur `-0` déjà en mémoire vaut `0` une fois enregistrée.


## Lot 10 — Volume, Fog, Sky, Weather, en 2D et en 3D (30 novembre 2026)

Le rendu de la scène devient une donnée de la scène : composant **Volume** (URP : Global / Local,
Blend Distance, Weight, Priority ; Bloom, Color Adjustments, White Balance, Vignette, Chromatic
Aberration, Film Grain, Fog aux trois modes d'Unity), **Sky** (ciel, soleil, lune, étoiles ; porte
l'heure de la scène et son cycle, donc enregistrés avec le projet et le jeu exporté) et **Weather**
(six temps, transitions, éclairs, pluie et neige). Les trois existent en 2D avec une disposition
adaptée. Détail, vérifications et limites : `docs/scene-atmosphere.md`.

## Rangement du menu (1er décembre 2026)

Le menu Add Component suit maintenant l'organisation d'Unity ; aucun composant n'a été inventé pour le remplir.

- **Catégories d'Unity, dans l'ordre d'Unity**, Physics 2D avant Physics. Les catégories propres à WarLike (Movement, Vehicles, Gameplay) viennent ensuite, comme les catégories qu'un package ajoute dans Unity.
- **Liste directe et alphabétique** dans chaque catégorie d'Unity, une ligne par composant, sans sous-dossier. La description s'affiche en bas du menu pour la ligne survolée ou sélectionnée au clavier.
- **Noms d'Unity** pour les composants qui ont un équivalent direct : Box Collider, Rigidbody, Light, Camera, Audio Source, Reflection Probe, Sprite Renderer, Tilemap, Animator, Canvas, Rect Transform, Playable Director. Seul le nom dans le menu change ; la carte de l'Inspector garde pour l'instant son titre WarLike (« Collider 3D »).
- **Un collider par forme**, comme dans Unity : Box, Sphere et Capsule Collider en 3D ; Box, Circle et Capsule Collider 2D en 2D. Chaque entrée ajoute le même composant Collider avec la forme déjà choisie.
- **Gameplay** garde un dossier par genre (Combat, RTS, Survie, Horreur, Paranormal…). Les 20 composants de jeu qui tombaient dans Miscellaneous et les 14 composants RTS rangés dans Navigation y sont classés. Miscellaneous ne contient plus que Wind Zone et Billboard.
- **Recherche** : elle trouve aussi les noms WarLike et les noms courants (« character controller », « spot light », « soleil »).
- **Composants natifs** : nom en clair et lieu d'exécution (« Deathmatch Rules · natif », « Rigidbody · C# local »).

Écarts connus avec Unity : Animation et Constraints restent deux catégories séparées, comme avant ; l'emplacement exact de l'Animator et des contraintes dans le menu d'Unity n'a pas été revérifié dans sa documentation.

**Mise à jour du 2 décembre 2026** : les colliders 3D sont maintenant de vrais composants séparés (Box, Sphere, Capsule, Mesh, Wheel, Terrain Collider), avec Character Controller, Hinge Joint, Fixed Joint, Articulation Body et Cloth, dans Physics. L'ancien « Collider 3D » et l'ancienne « Articulation 3D » ne sont plus proposés ; les objets qui les ont les gardent, lus et simulés comme avant. Voir `docs/unity-physics-3d.md`.

**Mise à jour du 2 décembre 2026 (2D)** : Box, Circle, Capsule, Composite, Custom et Tilemap Collider 2D sont de vrais composants dans Physics 2D. Collider 2D, Articulation 2D et Zone de forces 2D (WarLike) ne sont plus proposés mais restent lus et simulés sur les anciens objets. Voir `docs/unity-physics-2d.md`.
