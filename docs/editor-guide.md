# WarLike Editor — guide de l'éditeur

> Document d'orientation rédigé le 1er décembre 2026 à partir du code de `main` (version `3.0.0-beta.8`). Il rassemble en un seul endroit ce qui était réparti entre le README et une quinzaine de documents. Il décrit le comportement présent dans le code ; il ne remplace pas la vérification dans un navigateur réel. Pour le moteur, voir [engine-guide.md](engine-guide.md) ; pour tout le reste, l'[index](README.md).

## 1. Ce qu'est l'éditeur

WarLike Editor est l'application de création ouverte par `index.html` : Hub de projets, Scene View, Hierarchy, Inspector, Project, Console, historique, studios (Blueprint, scripts, animation) et fenêtres. Son point d'entrée est `js/editor.js`, son interface vit dans `js/ui/` et ses styles dans `css/`. **Rien de tout cela n'est copié dans un jeu exporté** ; Play utilise en revanche le même runtime que l'export (voir [engine-guide.md](engine-guide.md)).

## 2. Démarrage

À l'ouverture, `js/editor.js` :

1. installe le stockage sûr (`safe-storage.js`), puis les services d'édition (`installEditorServices`) ;
2. charge les réglages de rendu et restaure les modèles GLB importés ;
3. affiche le **Hub** avant d'initialiser les systèmes optionnels, pour que le choix du projet soit visible tout de suite ;
4. initialise fenêtres, menus, Inspector, entrées et moteur de rendu.

Un nouveau projet 3D contient seulement Main Camera, Terrain et Directional Light ; un nouveau projet 2D seulement une caméra 2D. L'ouverture d'un projet passe par `js/core/project-hub.js` et `js/core/workspaces.js`.

## 3. Les zones de l'écran

| Zone | Rôle | Code | Document |
| --- | --- | --- | --- |
| Hub | Créer, ouvrir, dupliquer, renommer et supprimer des projets ; choisir 2D ou 3D et le type de jeu | `js/core/project-hub.js`, `js/ui/simple-hub.js` | [genre-templates.md](genre-templates.md) |
| Barre de menus | Fichier, Édition, GameObject, Assets, Component, Game, Window, Aide | `js/ui/studio-menu.js`, `js/ui/unity-menubar.js` | — |
| Barre d'outils | 🎨 Éditeur, ▦ Bibliothèque d'outils, ＋ Créer, ✦ Rendu, Affichage, Play, sauvegarde | `js/editor.js`, `js/ui/scene-view-toolbar.js` | [editor-create-menu.md](editor-create-menu.md) |
| Hierarchy | Arbre des objets, sélection, recherche, glisser pour re-parenter | `js/ui/hierarchy-view.js` | [editor-tree-game-kits.md](editor-tree-game-kits.md) |
| Scene View | Vue d'édition 2D (Canvas) ou 3D (WebGL), Gizmos, placement | `js/core/renderer.js`, `js/core/viewport-3d.js`, `js/core/gizmos-2d.js`, `js/core/gizmos-3d.js` | [editor-2d-workflow.md](editor-2d-workflow.md) |
| Inspector | Propriétés et composants de la sélection ou d'une ressource | `js/ui/inspector*.js` | [inspector-unity-workflow.md](inspector-unity-workflow.md) |
| Project | Ressources, dossiers, import, création de documents | `js/core/asset-browser.js`, `js/ui/project-create-browser.js` | [imported-assets-and-export.md](imported-assets-and-export.md) |
| Console et History | Messages et étapes d'édition | `js/ui/workspace.js`, `js/core/history.js` | — |

### Menus

| Menu | Entrées |
| --- | --- |
| Fichier | Nouvelle scène, Importer une scène, Importer Godot (`.tscn` / `.gd`), Récupérer la scène précédente, Exporter une scène, Sauvegarde Cloud |
| Édition | Annuler, Rétablir, Dupliquer, Supprimer |
| GameObject | Créer GameObject, Character, Hotspot |
| Assets | Bibliothèque d'assets, Asset Store, WarLike Library, packs 2D / 3D, Blueprints, plugins de la communauté |
| Component | Ajouter un composant…, Ouvrir Blueprint |
| Game | Play / Stop |
| Window | Ouvrir Scene, Afficher Console, Recentrer caméra, grille, dispositions, C# Runtime, Maximiser / Restaurer la scène |
| Aide | Documentation, Raccourcis clavier, diagnostic WebGPU / WGSL, code source |

## 4. Créer et modifier

- **＋ Créer → Ajouter à la scène** crée de vrais objets dans la scène courante, sérialisés avec le projet et annulables. Les primitives 3D demandent la vue 3D, les objets 2D la vue 2D, et les éléments d'interface un Canvas existant ; sinon l'éditeur affiche un message au lieu de créer.
- **Project → ＋ Créer un asset** crée un document de conception JSON lié au projet. Ce n'est pas encore un asset de runtime.
- **Ajouter un composant** cherche parmi les composants Web et C# local. En sélection multiple, il ajoute le composant manquant à chaque objet.
- Un composant n'est pas un prefab : voir [component-vs-prefab.md](component-vs-prefab.md).

Chaque modification durable doit appeler `record('libellé')` pour entrer dans l'historique, puis `notify()` pour rafraîchir l'interface.

## 5. Raccourcis et souris

| Entrée | Effet | Code |
| --- | --- | --- |
| Clic / Ctrl ou Maj + clic | Sélection simple / multiple | `js/core/input.js` |
| Glisser dans le vide | Rectangle de sélection | `js/core/input.js` |
| Ctrl/Cmd + A | Tout sélectionner (hors Play) | `js/core/input.js` |
| Échap | Vider la sélection, annuler un glissement, fermer un menu | `js/core/input.js` |
| Ctrl/Cmd + Z · Ctrl/Cmd + Maj + Z ou Ctrl/Cmd + Y | Annuler · Rétablir | `js/core/input.js` |
| Ctrl/Cmd + D | Dupliquer la sélection | `js/core/input.js` |
| Suppr / Retour arrière | Supprimer la sélection | `js/core/input.js` |
| Ctrl/Cmd + C, X, V | Copier, couper, coller des objets avec de nouveaux identifiants | `js/ui/clipboard-controls.js` |
| Q, W, E, R, T, Y | Main, déplacement, rotation, échelle, rectangle, transformation combinée | `js/ui/workspace.js` |
| F | Cadrer la sélection | `js/ui/desktop-interactions.js` |
| Ctrl/Cmd + S | Enregistrer le projet dans le Hub | `js/ui/desktop-interactions.js` |
| Ctrl/Cmd + Maj + S | Exporter la scène en JSON | `js/ui/desktop-interactions.js` |
| Ctrl/Cmd + P | Play / Stop | `js/ui/desktop-interactions.js` |
| Ctrl + molette | Taille de l'interface, de 75 % à 140 % | `js/ui/desktop-interactions.js` |
| Molette | Zoom de la vue | `js/core/input.js` |
| Clic droit | Menu contextuel de la zone survolée | `js/ui/desktop-interactions.js` |

Les raccourcis sont ignorés quand le curseur est dans un champ de texte ou quand le Hub est ouvert. Pendant Play, Dupliquer, Supprimer, Tout sélectionner et l'enregistrement sont désactivés ; l'espace et les flèches sont réservés au jeu. La navigation 3D à la souris (orbite, regard libre, déplacement) est décrite dans la section « Souris et navigation de logiciel » du [README](../README.md).

## 6. Fenêtres et dispositions

Géré par `js/ui/docking.js` et `js/ui/resizable-window.js`.

- Les séparateurs entre Hierarchy, Scene et Inspector se glissent ; un double-clic rétablit la taille par défaut. Au clavier : flèches, Maj pour un pas plus grand, Début / Fin pour les limites.
- Hierarchy, Inspector et Project peuvent être détachés en fenêtres flottantes, redimensionnés par leurs bords et regroupés en onglets.
- **Window** propose quatre dispositions : Défaut, Grande scène, Inspection et Bibliothèque. S'y ajoutent Enregistrer / Charger ma disposition, Réinitialiser disposition et Maximiser / Restaurer la scène.

Ces préférences sont des données d'interface, stockées à part des projets :

| Clé `localStorage` | Contenu |
| --- | --- |
| `warlike.workspace.layout.v1` | Largeurs, fenêtres flottantes, groupes d'onglets |
| `warlike.workspace.layout.custom.v1` | Disposition personnelle enregistrée |
| `warlike.projectHeight` | Hauteur du panneau Project |
| `warlike.toolbar.expanded.v1` | État de la barre d'outils |
| `warlike.workspace.ui-schema.v2` | Marqueur de la migration d'interface déjà faite |
| `warlike.workspace.layout.before-scene-first.v2` | Copie de l'ancienne disposition, conservée par la migration |

La migration vers la disposition « scène d'abord » ne s'exécute qu'une fois, garde une copie de l'ancienne disposition et ne touche à aucune clé de projet. Couleurs, typographie, curseur et taille de l'interface se règlent dans 🎨 Éditeur (`js/ui/editor-appearance.js`, `js/ui/editor-palette.js`).

## 7. Annuler et rétablir

`js/core/history.js` garde une chronologie **par espace** (2D et 3D). Chaque étape est une copie complète de la scène, du projet de jeu et de la sélection.

- 80 étapes au maximum ; au-delà d'un budget de 24 millions de caractères, les plus anciennes sont supprimées, mais l'étape courante et la précédente sont toujours gardées.
- L'historique vit en mémoire : il est perdu au rechargement de la page.
- `record()` n'enregistre rien pendant Play, et Annuler / Rétablir y sont désactivés.
- Revenir à une étape restaure aussi la sélection qu'elle avait.

## 8. Play dans l'éditeur

Play copie la scène, exécute le jeu sur un clone, puis **restaure toujours** la scène d'édition à l'arrêt : objets, sélection, projet, caméra et heure de la scène. Si une vérification préalable échoue (composant incompatible avec le runtime choisi, erreur Blueprint bloquante), Play ne démarre pas et le statut affiche l'erreur. Changer d'espace 2D / 3D est refusé pendant Play. Détails dans [engine-guide.md](engine-guide.md) et [runtime-acceptance.md](runtime-acceptance.md).

**Play et les scènes du projet.** Le jeu démarre dans la scène affichée. Quand il la recharge (« recommencer le niveau ») ou y revient depuis une autre scène, il retrouve cette scène **telle qu'elle est éditée**, pas sa dernière capture, et même si elle n'a jamais été capturée — comme dans le jeu exporté. Les autres scènes sont celles enregistrées dans le projet (Blueprint › Projet & export). Quand le jeu change de scène, la Hierarchy affiche le nom et les objets de la scène où il se trouve, et la sélection faite dans la scène quittée est abandonnée. Stop restaure le projet : ses scènes capturées ne sont pas modifiées par une partie.

## 9. Sauvegarde et export

| Action | Résultat |
| --- | --- |
| Sauvegarde automatique | Scène de travail dans `warlike.scene.v1` ; suspendue pendant Play et quand le Hub est ouvert |
| Ctrl/Cmd + S, bouton ↓ | Projet nommé enregistré dans le Hub (IndexedDB avec miroir `localStorage`) |
| Export JSON | Fichier de scène, avec les modèles GLB importés qu'elle référence |
| Fichier → Récupérer la scène précédente | Restaure la copie de secours locale |
| Export du jeu | ZIP Web jouable, sans éditeur ; pas d'exécutable natif |

Les projets restent dans ce navigateur et cette origine : effacer les données du site les supprime. Pour changer de machine, exporter. Voir [durable-storage.md](durable-storage.md) et [imported-assets-and-export.md](imported-assets-and-export.md).

## 10. Studios et outils intégrés

| Outil | Document |
| --- | --- |
| Blueprint Studio / WarNode | [blueprint-game-builder.md](blueprint-game-builder.md), [blueprint-inspector.md](blueprint-inspector.md) |
| Script Studio | [script-languages.md](script-languages.md), [warscript.md](warscript.md) |
| Animation Studio, Animator, Timeline | [animation-studio.md](animation-studio.md), [animator-controller-preservation.md](animator-controller-preservation.md) |
| FX Studio et coop locale | [creative-studios-and-lan.md](creative-studios-and-lan.md) |
| Tilemap Editor 2D | [tilemap-and-sprite-animation-2d.md](tilemap-and-sprite-animation-2d.md) |
| Outils de physique 2D | [editor-physics2d-reliability-2026-11-19.md](editor-physics2d-reliability-2026-11-19.md) |
| Caméra 3D : cible et prévisualisation | [camera3d-target-preview-transitions.md](camera3d-target-preview-transitions.md) |
| World Builder / Gaia | [world-builder-gaia-p0-roadmap.md](world-builder-gaia-p0-roadmap.md) |
| Import Godot et paquets Unity | [godot-import.md](godot-import.md), [unity-asset-compatibility.md](unity-asset-compatibility.md) |

## 11. Modifier l'éditeur sans casser les projets

Toute contribution à l'interface suit la règle WL-COMPAT-001 d'[AGENTS.md](../AGENTS.md). En pratique :

- un changement de menu, de CSS, de fenêtre ou de disposition ne réécrit jamais la scène, les scripts, les assets ni les sauvegardes ;
- ne jamais appeler `localStorage.clear()` ni supprimer `warlike.hub.projects.v1`, `warlike.hub.project.*` ou `warlike.save.v1:*` ;
- une nouvelle disposition par défaut s'applique une seule fois, avec copie de l'ancienne et possibilité de réinitialiser ;
- un composant ancien ou inconnu est conservé et signalé, jamais supprimé ;
- le code d'interface va dans `js/ui/` et n'est importé par aucun module du lecteur ; pour qu'un module du cœur appelle l'éditeur, passer par `editorServices`.

Avant de livrer : ouvrir une sauvegarde ancienne et une récente, comparer objets, identifiants, composants et chemins d'assets avant et après, vérifier la persistance après actualisation, et tester au moins un projet 2D et un projet 3D dans un navigateur réel. Tests à lancer :

```bash
npm test
node --test tests/legacy-editor-layout-migration.test.mjs
node scripts/test-editor-layout-browser.mjs
node scripts/test-legacy-scene-reopen-browser.mjs
```

Les deux derniers demandent Playwright et un navigateur installé (`npx playwright install chromium`).

## 12. Limites connues

- Le déplacement libre de tous les onglets entre toutes les zones, comme dans Unity, n'est pas pris en charge : seuls Hierarchy, Inspector et Project se détachent et se regroupent.
- Les éléments d'interface de jeu créés depuis ＋ Créer ne sont pas tous interactifs en Play.
- Les documents créés dans Project sont des documents de conception, pas une base d'assets de runtime.
- L'historique n'est pas conservé entre deux sessions.
