# Documentation de WarLike Engine — index

Ce dossier contient plus de cent documents écrits au fil des versions. Cette page les classe par sujet pour qu'on trouve le bon sans connaître son nom de fichier.

**Par où commencer**

| Tu veux… | Lis |
| --- | --- |
| Comprendre le moteur : scène, Play, boucle d'exécution, export | [engine-guide.md](engine-guide.md) |
| Comprendre l'éditeur : zones, raccourcis, fenêtres, sauvegarde | [editor-guide.md](editor-guide.md) |
| Créer ton premier jeu sans rien connaître | [debuter-de-zero.html](debuter-de-zero.html) |
| Lire le guide illustré intégré à l'application | [index.html](index.html) |
| Connaître la frontière Engine / Editor | [ARCHITECTURE.md](../ARCHITECTURE.md) |
| Contribuer sans casser les projets existants | [AGENTS.md](../AGENTS.md) |

> Beaucoup de documents portent une date ou un numéro de phase : ils décrivent un état vérifié à ce moment-là. En cas de désaccord entre deux documents, le plus récent et le code font foi. Aucun document ne vaut certification : voir [runtime-acceptance.md](runtime-acceptance.md).

## Architecture et direction

- [unity-6000-6-web-architecture.md](unity-6000-6-web-architecture.md) — spécification cible Engine / Editor inspirée d'Unity 6000.6
- [unity-1-foundations.md](unity-1-foundations.md) — fondation inspirée d'Unity 1.0
- [unity-feeling-acceptance.md](unity-feeling-acceptance.md) — contrat de livraison « Unity Feeling »
- [unity-gap-audit-2026-11.md](unity-gap-audit-2026-11.md) — audit des écarts avec Unity 6
- [unity-component-parity-2026.md](unity-component-parity-2026.md) — audit du menu Add Component
- [components-p0-p4-roadmap.md](components-p0-p4-roadmap.md) — contrat de livraison des composants, P0 à P4
- [WARLIKE-ENGINE-INSPIRATIONS.md](WARLIKE-ENGINE-INSPIRATIONS.md) — inspirations ouvertes, architecture originale
- [warlike-project-references.md](warlike-project-references.md) — références choisies et direction
- [EXTERNAL-ENGINES.md](EXTERNAL-ENGINES.md) — moteurs tiers embarqués et licences
- [releases/](releases/README.md) — notes techniques des versions successives

## Moteur : scène, exécution et stockage

- [scene-commands.md](scene-commands.md) — écritures de scène par commandes
- [shared-runtime-and-data-ports.md](shared-runtime-and-data-ports.md) — exécution commune Web / C#, ordre d'une image, ports de données
- [runtime-foundation.md](runtime-foundation.md) — physique, caméra et interactions en Play
- [runtime-acceptance.md](runtime-acceptance.md) — débogueur, Play et export : périmètre vérifié
- [reference-gameplay-runtime.md](reference-gameplay-runtime.md) — perception IA et Blueprints cohérents
- [durable-storage.md](durable-storage.md) — projets et prefabs dans IndexedDB
- [game-save-outcomes.md](game-save-outcomes.md) — sauvegardes de progression et fins
- [persistent-objects-autoload.md](persistent-objects-autoload.md) — objets persistants entre les scènes (autoloads)
- [browser-load-and-edge.md](browser-load-and-edge.md) — charge du navigateur et tenue dans Edge
- [math-core-v1.md](math-core-v1.md) — noyau mathématique
- [component-vs-prefab.md](component-vs-prefab.md) — différence entre composant et prefab
- [object-tags-groups.md](object-tags-groups.md) — tags : les groupes d'objets
- [timeline-keys-subtitles-blends.md](timeline-keys-subtitles-blends.md) — Timeline : clés d'objets, sous-titres, fondus de caméra, tremblement
- [gameplay-animation-p2-p3.md](gameplay-animation-p2-p3.md) — gameplay et animation modulaires

## Éditeur

- [inspector-unity-workflow.md](inspector-unity-workflow.md) — fonctionnement de l'Inspector
- [editor-create-menu.md](editor-create-menu.md) — création d'objets et Project Browser
- [editor-2d-workflow.md](editor-2d-workflow.md) — création 2D, Camera2D et composants natifs
- [editor-tree-game-kits.md](editor-tree-game-kits.md) — arbre de l'éditeur et kits de construction
- [editor-physics2d-reliability-2026-11-19.md](editor-physics2d-reliability-2026-11-19.md) — outils de physique 2D
- [tilemap-and-sprite-animation-2d.md](tilemap-and-sprite-animation-2d.md) — Tilemap Editor et animation de sprites
- [camera3d-target-preview-transitions.md](camera3d-target-preview-transitions.md) — caméra 3D : cible, prévisualisation, transitions
- [3d-authoring-integrity-2026-11-26.md](3d-authoring-integrity-2026-11-26.md) — intégrité des aperçus, prefabs et lumières
- [authored-play-scene.md](authored-play-scene.md) — projets vides, sans gameplay implicite
- [manual-authoring.md](manual-authoring.md) — construire un jeu sans scène ni rôle prédéfini
- [world-builder-gaia-p0-roadmap.md](world-builder-gaia-p0-roadmap.md) — World Builder et Gaia

## Scripts, Blueprint et logique

- [script-languages.md](script-languages.md) — WarScript, JavaScript, TypeScript, C# : ce qui s'exécute où
- [warscript.md](warscript.md) — le langage WarScript
- [warscript-csharp-conversion.md](warscript-csharp-conversion.md) — conversion WarScript → C#
- [script-security.md](script-security.md) — sécurité et autorisation des scripts
- [blueprint-game-builder.md](blueprint-game-builder.md) — Blueprint Studio, de l'idée au jeu Web
- [blueprint-inspector.md](blueprint-inspector.md) — Hub, Mon Blueprint et Détails
- [native-blueprint-actions.md](native-blueprint-actions.md) — actions d'entrée nommées dans Blueprint
- [native-script-actions.md](native-script-actions.md) — actions de script natives
- [narrative-director.md](narrative-director.md) — cinéma interactif
- [NATIVE-BOOST.md](NATIVE-BOOST.md) — intégration C# et C++
- [engine-toolchain-rust-python-wgsl.md](engine-toolchain-rust-python-wgsl.md) — Rust, Python et WGSL
- [community-sdk.md](community-sdk.md) — SDK communautaire et plugins

## Rendu

- [scene-atmosphere.md](scene-atmosphere.md) — Volume, brouillard, ciel et météo, 2D et 3D
- [rendering-performance-3d.md](rendering-performance-3d.md) — tri par frustum et instanciation
- [3d-pbr-transparency-2026-11-17.md](3d-pbr-transparency-2026-11-17.md) — matériaux et transparences
- [3d-gameplay-materials-2026-11-16.md](3d-gameplay-materials-2026-11-16.md) — parcours 3D, collisions communes et matériaux
- [phase3-dynamic-sun-shadows.md](phase3-dynamic-sun-shadows.md) — ombres dynamiques du soleil
- [phase3-ambient-glb-specular.md](phase3-ambient-glb-specular.md) — réflexion ambiante des matériaux glTF
- [phase3-hdr-rgbm-environment-ibl.md](phase3-hdr-rgbm-environment-ibl.md) — environnement HDR / IBL
- [phase3-hdri-import-local-probes.md](phase3-hdri-import-local-probes.md) — import HDRI et zones d'influence
- [phase4-reflection-probes-ggx.md](phase4-reflection-probes-ggx.md) — sondes de réflexion
- [render-animation-production-2026-11-19.md](render-animation-production-2026-11-19.md) — physique, rendu d'environnement et avatar humanoïde
- [ocean-system-2d-3d.md](ocean-system-2d-3d.md) — système d'océan
- [ocean-export-evidence-2026-11-19.md](ocean-export-evidence-2026-11-19.md) — preuve visuelle d'export de l'océan

## Physique

- [physics-2d.md](physics-2d.md) — physique 2D
- [physics2d-contact-events.md](physics2d-contact-events.md) — événements Collision et Trigger 2D
- [RAPIER-PLAYMODE.md](RAPIER-PLAYMODE.md) — physique 3D et personnages
- [physical-object-interaction-3d.md](physical-object-interaction-3d.md) — interaction physique avec les objets 3D
- [native-platform-motion.md](native-platform-motion.md) — plateformes mobiles

## Animation

- [animation-studio.md](animation-studio.md) — Animation Studio et Animator
- [animator-controller-preservation.md](animator-controller-preservation.md) — conservation des Animator Controllers
- [animation-prefabs-scripting-depth-2026-11-19.md](animation-prefabs-scripting-depth-2026-11-19.md) — animation, scripts et prefabs
- [creative-studios-and-lan.md](creative-studios-and-lan.md) — Animator, FX Studio et coop locale

## Entrées, interface de jeu et HUD

- [native-gamepad.md](native-gamepad.md), [native-gamepad-focus.md](native-gamepad-focus.md) — manette et focus
- [native-custom-input.md](native-custom-input.md), [native-remapped-interaction.md](native-remapped-interaction.md) — entrées personnalisées et remappées
- [native-2d-driver-input.md](native-2d-driver-input.md), [native-3d-driver-input.md](native-3d-driver-input.md) — entrées du conducteur
- [warlike-native-ui.md](warlike-native-ui.md), [native-game-ui-phase3.md](native-game-ui-phase3.md) — interface native des jeux
- [native-hud.md](native-hud.md), [native-objective-hud.md](native-objective-hud.md) — HUD et objectifs
- [native-checkpoint.md](native-checkpoint.md), [native-scene-spawn.md](native-scene-spawn.md) — points de contrôle et entrées de scène

## Combat et IA

- [combat-scripts.md](combat-scripts.md) — trois méthodes pour construire le même combat
- [combat-blueprints.md](combat-blueprints.md), [combat-melee.md](combat-melee.md), [combat-firearms.md](combat-firearms.md), [combat-magic.md](combat-magic.md) — combat 2D / 3D
- [native-faction-combat.md](native-faction-combat.md), [native-care-inventory.md](native-care-inventory.md) — factions, soins et transferts
- [ai-authoring.md](ai-authoring.md), [enemy-intelligence.md](enemy-intelligence.md) — IA des ennemis et des NPC
- [fps-extension.md](fps-extension.md), [rts-extension.md](rts-extension.md) — extensions FPS et RTS
- [platformer-extension.md](platformer-extension.md) — extension Action-Plateforme 2D (ennemis, pièges, attaque, vies, kit)
- [battle-royale-extension.md](battle-royale-extension.md) — extension Battle Royale 3D (zone, combattants, dernier debout, kit)
- [simulation-extension.md](simulation-extension.md) — extension Simulation 2D/3D (machines, stocks, vente, panneau, kit)
- [scene-atmosphere.md](scene-atmosphere.md) — Volume, Fog, Sky, Weather en 2D et en 3D
- [browser-diagnostic.md](browser-diagnostic.md) — page `diagnostic.html` : ce que fait un navigateur et sa carte graphique
- [showcase-scenes.md](showcase-scenes.md) — vitrines jouables 3D et 2D
- [fps-tps-directional-certification.md](fps-tps-directional-certification.md), [p5-fps-tps-certification.md](p5-fps-tps-certification.md) — certification FPS / TPS

## Véhicules

- [vehicle-driving.md](vehicle-driving.md), [vehicle-physics-foundation.md](vehicle-physics-foundation.md) — conduite et fondation physique
- [ground-vehicle-rapier.md](ground-vehicle-rapier.md), [ground-vehicle-editor-v3.md](ground-vehicle-editor-v3.md) — véhicules terrestres
- [aircraft-flight-physics.md](aircraft-flight-physics.md), [aircraft-rapier-v2.md](aircraft-rapier-v2.md), [aircraft-pilot-v3.md](aircraft-pilot-v3.md), [aircraft-camera-v4.md](aircraft-camera-v4.md), [aircraft-certification-v5.md](aircraft-certification-v5.md), [aircraft-systems-v6.md](aircraft-systems-v6.md), [aircraft-landing-gear-v7.md](aircraft-landing-gear-v7.md) — véhicules aériens, V1 à V7

## Ressources, import et export

- [imported-assets-and-export.md](imported-assets-and-export.md) — modèles importés et jeux exportés
- [portable-assets-and-export-validation.md](portable-assets-and-export-validation.md) — assets importés et validation de l'export Web
- [standalone-runtime-profiler-validation-2026-11-19.md](standalone-runtime-profiler-validation-2026-11-19.md) — lecteur autonome et mesures
- [complete-model-library.md](complete-model-library.md), [free-assets-and-animation.md](free-assets-and-animation.md), [game-sound-library.md](game-sound-library.md) — bibliothèques livrées
- [library-transfer.md](library-transfer.md) — transfert depuis WarLike Library
- [unity-asset-compatibility.md](unity-asset-compatibility.md) — assets compatibles Unity
- [godot-import.md](godot-import.md), [godot-scene-lifecycle.md](godot-scene-lifecycle.md), [gdscript-compatibility.md](gdscript-compatibility.md), [gdscript-node-api.md](gdscript-node-api.md), [gdscript-parser.md](gdscript-parser.md) — interopérabilité Godot

## Genres, jeux et scènes de référence

- [genre-templates.md](genre-templates.md) — templates et genres de jeu
- [hero-forge.md](hero-forge.md), [adventure.md](adventure.md), [survival.md](survival.md), [liens-de-vie.md](liens-de-vie.md), [gostomel.md](gostomel.md) — jeux et genres jouables
- [warlike-one.md](warlike-one.md), [warlike-one-trailer.md](warlike-one-trailer.md) — WARLIKE ONE
- [chambre-07-narrative-v2.md](chambre-07-narrative-v2.md) — CHAMBRE 07
- [showcase-scenes.md](showcase-scenes.md), [scenes-demo.md](scenes-demo.md), [field-lab.md](field-lab.md) — vitrines et terrain d'essai
- [native-demo-playability.md](native-demo-playability.md) — fiabilisation des jeux natifs
- [phase1-phase2-certification-scenes.md](phase1-phase2-certification-scenes.md) — scènes de certification

## Tenir cet index à jour

Quand un document est ajouté dans `docs/`, l'ajouter ici dans la section qui convient. Si un nouveau document remplace un ancien, le dire en tête de l'ancien plutôt que de le supprimer.
