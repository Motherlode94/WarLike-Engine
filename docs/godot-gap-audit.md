# Relevé d'écarts — WarLike + Godot embarqué (lots GODOT.02 à GODOT.13)

Relevé du 26 décembre 2026, base `ba89e99f`. Il précède toute implémentation, comme demandé par le propriétaire.

**Méthode et limites.** Lecture des modules cités et recherche dans le code, les tests et les scénarios navigateur. Rien n'a été exécuté pour ce relevé, sauf le prototype GODOT.01 (`godot/prototype-01`, PR #887). Une ligne « existe » veut dire « le code et un test existent », pas « certifié ».

## Décision du propriétaire (26 décembre 2026)

WL-GODOT-001 reste en vigueur : Godot est le moteur réel de rendu et de simulation, en 2D et en 3D, pour la Scene View et le Play.

| Système | Technologie |
| --- | --- |
| Interface, docking, Hierarchy, Inspector | WarLike |
| GameObjects et composants, assets, sérialisation des projets | WarLike |
| WarScript et WarNode | WarLike |
| Viewport Scene 2D et 3D, rendu, physique 2D et 3D, exécution | Godot embarqué |
| Synchronisation éditeur / runtime | Bridge WarLike–Godot |

WarLike est la source de vérité ; Godot exécute sa représentation technique ; l'utilisateur ne manipule ni les Nodes ni l'Inspector de Godot. Conditions : pas d'abandon du moteur actuel avant certification, pas de perte de compatibilité, pas d'investissement majeur dans WebGL 1 hors maintenance, pas de surcoût Cloudflare sans autorisation, GPU réel avant certification.

## Trois conséquences à connaître avant de commencer

1. **Pas d'éditeur Godot dans le navigateur, donc pas de scènes `.tscn` par projet.** Le runtime Web ne contient pas l'importeur de l'éditeur. La scène doit être construite à l'exécution, à partir du document WarLike, par un hôte GDScript générique : un seul paquet Godot pour tous les projets et tous les jeux exportés. Le prototype le fait déjà en petit (nœuds créés en code).
2. **Un contrat de pont existe déjà.** `js/core/scene-contract.js` produit `canonicalScene()` (`warlike.scene.v2` : identifiants stables, `parentId`, `active`, Transform local, composants) et `bridgeScene()` (version 6), utilisé par le pont C# local. C'est le point de départ du bridge Godot, pas un format à réinventer.
3. **Les références se chevauchaient.** L'ancien tableau d'`ARCHITECTURE.md` numérotait GODOT.00 à GODOT.11 avec d'autres contenus. Il est remplacé par la feuille de route du 26 décembre 2026, avec une table de correspondance.

## Existant, partiel, manquant

Côté WarLike, ce que chaque lot trouve déjà en place. « Existant » : code et scénario navigateur. « Partiel » : code présent, couverture incomplète ou à adapter. « Manquant » : rien trouvé.

| Fonction | État | Où |
| --- | --- | --- |
| Document de scène canonique, identifiants stables, hiérarchie, Transform local | Existant | `scene-contract.js`, `scene-graph-v2.js` |
| Contrat de pont versionné | Partiel | `bridgeScene()` version 6, écrit pour le pont C# |
| Hierarchy, Inspector, sélection, historique | Existant | `js/ui/`, `test-scene-history-play-browser` |
| Désactivation d'un parent étendue aux descendants | Existant | `active-hierarchy.js` |
| Gizmos, transformations locales et globales, sélection multiple | Existant | `gizmos-3d.js`, trois scénarios |
| Aimantation à la grille | Existant | scénarios de gizmos (0,5 m) |
| Placement sur les surfaces | Partiel | `placement-tool.js` ; aimantation aux surfaces et aux angles listée comme non prouvée dans `manipulation-audit.md` |
| Vues orthographiques 3D | Partiel | code présent ; non prouvé avec les gizmos |
| TileMap | Existant | `tilemap-2d.js`, `test-tilemap-mouse-browser` |
| Éditeur de TileSet | Partiel | six modules le mentionnent, un seul test |
| Pivots de sprites | Existant | `sprite-pivot-2d.js` |
| Calques et ordre de rendu 2D | Partiel | `post-2d-layers.js` ; à relever en détail avant GODOT.05 |
| Édition visuelle des collisions 2D | Partiel | `collider-editor-2d.js`, formes prédéfinies |
| Édition de polygones libres | Manquant | — |
| Guides et règles 2D | Manquant | — |
| Play et Stop avec restauration exacte | Existant | `play-session.js` |
| Pause et pas à pas | Existant | `#editorPause`, `#editorStep` |
| Vue Jeu détachée, Scene View pendant Play | Existant | deux scénarios |
| Lancer la scène courante | Partiel | une occurrence ; à relever avant GODOT.07 |
| Inspection des objets pendant Play | Partiel | Scene View en Play prouvée ; édition des valeurs en Play à relever |
| Chargement de GLB | Existant | `glb-package.js` ; Draco refusé |
| Export Web d'un jeu | Existant | `game-build.js` |
| Diagnostics de ce qui n'est pas pris en charge | Existant | `runtime-capabilities.js` |
| Coop locale | Manquant | fenêtre de salon retirée du code |
| Runtime Godot embarqué | Partiel | prototype isolé GODOT.01 |
| Hôte Godot générique, table identifiant → Node, mapping des composants | Manquant | — |

## Écarts, ligne par ligne

| Lot | Existe dans WarLike, à réutiliser | Apporté par Godot | À construire | Preuve attendue |
| --- | --- | --- | --- | --- |
| **GODOT.02** Hébergement du runtime | Plan R2 (`docs/assets-r2-migration-plan.md`, PR #888) ; `_headers` | `index.wasm` 39,5 Mo (10,2 Mo gzip), `index.js` 0,28 Mo | Servir un fichier au-dessus de la limite Pages de 25 Mio. Trois voies à comparer : R2 (coût à autoriser) ; fichier précompressé sous 25 Mio, décompressé par la page (aucun coût, à prouver) ; modèle d'export recompilé sans les modules inutiles | Démarrage depuis l'hébergement réel, cache, type MIME `application/wasm`, Chrome, Firefox, Safari |
| **GODOT.03** Bridge GameObject ↔ Node | `canonicalScene`, `runtimeEntities`, `runtimeFrame` (`scene-contract.js`) ; `scene-graph-v2.js` (matrices locales et mondiales, reparentage) ; `sceneWrites()` (révision de scène) | Scene tree, `JavaScriptBridge` (prouvé dans GODOT.01 pour une commande) | Hôte GDScript générique : créer, supprimer, reparenter, activer, renommer ; table identifiant WarLike → Node ; conversion d'unités (64 unités = 1 m) et d'axes (WarLike `x, elevation3d, y` → Godot `x, y, z`) ; erreurs explicites ; version du protocole | Aller-retour document → Godot → lecture, 2D et 3D, parent / enfant / petit-enfant, pivots, rotations, échelles |
| **GODOT.04** Synchronisation Hierarchy et Inspector | Hierarchy, Inspector, sélection, historique : inchangés. `scene-commands.js`, `active-hierarchy.js` (désactivation d'un parent) | — | Envoyer au bridge les écritures de scène par différence (pas la scène entière à chaque frappe) ; sélection et picking renvoyés par Godot vers la sélection WarLike | Une valeur saisie dans l'Inspector se voit dans le viewport Godot en une image ; Ctrl+Z et Ctrl+Y exacts ; un GameObject vide ne crée aucun nœud visible |
| **GODOT.05** Construction 2D | `tilemap-2d.js` et `scripts/test-tilemap-mouse-browser.mjs` ; `sprite-pivot-2d.js` ; `collider-editor-2d.js`, `collider-shapes-2d.js` ; `scene-camera-2d.js` ; aimantation ; `post-2d-layers.js` | Rendu 2D, `TileMapLayer`, ordre de dessin (`z_index`, calques), `Camera2D` | Projeter sprites, tilemaps, calques et ordre de rendu ; les outils d'édition restent ceux de WarLike et dessinent leurs poignées au-dessus du viewport | Même image qu'aujourd'hui sur un projet 2D réel (`test-real-project-2d-browser`) |
| **GODOT.06** Construction 3D | `gizmos-3d.js` et ses trois scénarios navigateur ; `placement-tool.js` (trois scénarios) ; `viewport-3d-picking.js` ; vues orthographiques ; `glb-package.js` et 10 078 GLB | Rendu 3D, lumières, ombres, `GLTFDocument` au chargement | Charger un GLB à l'exécution depuis l'adresse WarLike ; picking par rayon côté Godot ; gizmos WarLike alignés sur la caméra Godot | GLB texturé et animé identique ; glisser de gizmo sans saut (`test-gizmo-drag-browser`) |
| **GODOT.07** Play, Pause, Step, Stop | `play-session.js` (clone à Play, restauration à Stop) ; pause et pas à pas (`#editorPause`, `#editorStep`) ; vue Jeu détachée (`test-game-view-detached-browser`) ; `test-scene-view-in-play-browser` | Boucle de simulation, `SceneTree.paused`, pas fixe | Un seul propriétaire du tick : en Play Godot avance, WarLike n'intègre plus ; Stop détruit l'arbre de Play et rend l'arbre d'édition | Stop rend exactement la scène et l'historique (`test-scene-history-play-browser`), en 2D et en 3D |
| **GODOT.08** Mapping des composants | 124 définitions (`component-definitions.js`) ; 37 clés de composants dans `scene-contract.js` ; `runtime-capabilities.js` pour dire ce qui n'est pas pris en charge | Corps, colliders, joints, navigation, caméras, lumières, audio, particules, animation | Table composant WarLike → nœuds Godot, composant par composant ; tout composant sans équivalent reste dans le document et produit un diagnostic (WL-COMPAT-001, invariant 5) | Tableau de couverture généré par un test : aucun composant « silencieux » |
| **GODOT.09** WarScript et WarNode | Interpréteur WarScript, `script-api-unity.js` (152 Ko d'API), `script-api-physics-3d.js`, `physics-queries.js` ; ordre des rappels GDScript déjà spécifié (`godot-scene-lifecycle.md`) | Requêtes physiques, signaux de collision | Faire lire et écrire les Transform et la physique par le bridge, de façon synchrone. Risque principal : chaque appel traverse la frontière JavaScript / WebAssembly ; à mesurer sur un script qui lit 1 000 positions par image | Scripts d'un projet réel inchangés ; coût par image mesuré |
| **GODOT.10** Sauvegarde et restauration | `project-format-v2.js`, `durable-storage.js`, `project-storage-guard.js` : inchangés, WarLike reste la source de vérité | — | Rien dans le format. Vérifier que rien d'issu de Godot n'entre dans une sauvegarde | Sauvegarde ancienne et récente rouvertes, comparaison des identifiants, Transform et composants |
| **GODOT.11** Export des jeux | `game-build.js` (archive, `game.json`), `player.bundle.js` | Runtime Web et paquet hôte | Archive = runtime Godot + paquet hôte + `game.json` + assets utilisés. Poids minimal d'un jeu : environ 10 Mo compressés au lieu de 1 | Jeu exporté joué hors du site, sans requête externe (`test-runtime-acceptance-browser`) |
| **GODOT.CERT.01** Certification | 144 scénarios navigateur, 78 workflows | — | Rejouer les scénarios des priorités 1, 2, 4 et 6 avec le backend Godot activé ; GPU réel ; Firefox et Safari | Tableau des scénarios, backend par backend |
| **GODOT.12** Guides et règles 2D | Rien trouvé (aucune occurrence de guides ni de règles) | Rien à l'exécution : c'est un outil d'éditeur | À écrire dans l'éditeur WarLike, par-dessus le viewport | Scénario navigateur |
| **GODOT.13** Édition visuelle des polygones | `collider-editor-2d.js`, `collider-shapes-2d.js` (formes de collision) | `Polygon2D`, `CollisionPolygon2D` à l'exécution | Étendre l'éditeur de formes existant aux polygones libres | Scénario navigateur |

## Les cinq inconnues techniques

À lever avant de construire GODOT.03 à GODOT.08 : chacune peut changer l'architecture.

| # | Question | Pourquoi elle compte | Preuve | Si elle échoue |
| --- | --- | --- | --- | --- |
| 1 | Le runtime peut-il être servi par Cloudflare Pages sans surcoût ? | `index.wasm` pèse 39,5 Mo ; Pages refuse les fichiers de plus de 25 Mio | GODOT.02 : fichier précompressé, vérifié puis décompressé par un chargeur WarLike, sur un déploiement réel | R2 en repli (coût à autoriser) ou modèle d'export recompilé |
| 2 | Un GLB se charge-t-il à l'exécution depuis une adresse, avec textures et animation ? | Les 10 078 GLB ne peuvent pas être importés à l'avance dans un paquet Godot | Un GLB animé du catalogue chargé par `GLTFDocument` dans le runtime Web | Conversion préalable des assets, donc un second pipeline |
| 3 | Que coûte la frontière JavaScript / WebAssembly pour les scripts ? | WarScript lit et écrit les Transform et interroge la physique de façon synchrone, objet par objet | Un script qui lit et écrit 1 000 positions par image, temps par image mesuré | Transferts groupés par image, ou exécution des scripts côté Godot |
| 4 | Deux viewports Godot (Scene et Game) tiennent-ils dans la même page ? | Scene et Game sont des instances isolées ; chacune coûte un contexte WebGL 2 et sa mémoire | Deux instances côte à côte, mémoire et nombre de contextes mesurés | Une instance et deux `SubViewport`, ou la vue Jeu dans une fenêtre séparée |
| 5 | Le prototype tourne-t-il sur Firefox, Safari et un GPU réel ? | Seul Chrome en rendu logiciel est prouvé | Le test de GODOT.01 sur ces navigateurs et sur une machine avec GPU | Liste des navigateurs pris en charge à restreindre et à annoncer |

## Hors de ce relevé, mais ouverts

- **Coop locale** : la fenêtre de salon n'est plus dans le code ; la PR #885 n'ajoute qu'un avis. Réparation à planifier.
- **Branches** : rien n'est supprimé. 788 branches fusionnées dans `main` et vérifiées ; 27 autres fusionnées dans une branche intermédiaire, à contrôler.
