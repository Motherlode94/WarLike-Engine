# ENGINE.CERT.01 et CERT.07 — Runtime Web et intégration Godot

Audit du 22 décembre 2026 sur [main à 04fe044](https://github.com/Motherlode94/WarLike-Engine/commit/04fe0443c8036b61cdaa74c31b1788fec6c03d20), version 3.0.0-beta.11.

**Décision.** Conserver le runtime Web actuel pour les projets existants. Les preuves couvrent la suite de référence, un cycle de jeu Web et l’import de scènes Godot 4. Elles ne démontrent ni un moteur Godot embarqué ni la capacité à simuler une grande armée à une fréquence donnée.

## CERT.01 — Contrôles de référence

Le journal du [job de qualité](https://github.com/Motherlode94/WarLike-Engine/actions/runs/50682849594/job/156392139708) donne le commit de test `409cbaadd4a4d3baf738d1362c195d6afe14c753` de la PR #868. Son arbre Git et celui du commit fusionné sont identiques, `a6cc94182704216eaa2aa3d58e22226980659793`. Ces résultats proviennent de la CI existante du 20 décembre, avant ajout de ce rapport et de la sonde Chromium.

| Vérification | Résultat et portée |
| --- | --- |
| Construction du runtime et vérification TypeScript | Réussies avec Node 22 |
| npm test | 2 877 réussis, 0 échec, 0 ignoré, 0 annulé |
| Tests Python avec isolation native | 10 réussis |
| WarLike.Tests et compilation du bridge .NET | 18 tests C# réussis, compilation réussie |
| [Scène complexe dans Chromium](https://github.com/Motherlode94/WarLike-Engine/actions/runs/50682849568/job/156392242173) | Play, profilage, Stop, export, lancement isolé, sauvegarde et restauration de progression réussis sur le même commit de test |
| [Intégrité Web](https://github.com/Motherlode94/WarLike-Engine/actions/runs/50682849568) | Les quatre jobs ont réussi, y compris les contrôles du rendu 3D et de l’export |

**Rejeu local.** Sources ciblées récupérées par l’API GitHub au commit de référence, Node 24.24.0. Les 85 tests ci-dessous ont réussi. Ce sous-ensemble recoupe la CI et ne s’ajoute pas à ses totaux. Le clone direct était indisponible. La suite intégrale et les builds natifs n’ont pas été relancés localement.

```bash
node --test --test-concurrency=3 tests/{physics-3d,gaia-terrain-physics,scene-graph-transforms,scene-instance,active-hierarchy,nav-*,strategy-camera,ui-minimap,godot-scene-import,startup-guard}.test.mjs
```

Pour reproduire le contrôle complet sur une copie de travail propre, suivre [.github/workflows/quality.yml](../.github/workflows/quality.yml), y compris l’isolation native pour Python et .NET. Les tests de navigateur du runtime suivent [engine-integrity.yml](../.github/workflows/engine-integrity.yml).

## CERT.07 — Chemin réellement observé

| Entrée | Chemin et constat |
| --- | --- |
| Éditeur | [editor.js](../js/editor.js) initialise séparément l’importateur et la vue 3D WarLike. |
| Import | [Interface](../js/ui/godot-scene-import.js) → [buildGodotImport](../js/core/godot-scene-import.js) → entités et scripts WarLike. La sélection des fichiers et l’ajout au document sont distincts de la conversion testée. |
| Lecteur Web | [bootstrap.js](../js/runtime/bootstrap.js) lance startRenderer, startGameSimulation et initRuntime3d. [La vue 3D](../js/core/viewport-3d-runtime.js) crée le renderer et le flux de jeu WarLike. |
| Simulation 3D | [viewport-3d-game-flow.js](../js/core/viewport-3d-game-flow.js) met à jour les agents puis utilise la session Rapier si elle existe, sinon la physique intégrée. |
| Distribution | Dans [runtime-files.json](../runtime-files.json), les deux chemins contenant godot sont les importateurs. Le seul chemin finissant par .wasm est native/dist/warlike_pathfinding.wasm. Aucun .pck listé. Ce relevé seul ne permet pas d’exclure des ressources embarquées autrement. |

### Sonde reproductible

Dans un dépôt complet avec les dépendances de développement installées, exécuter les commandes suivantes. La variable facultative CHROMIUM_PATH sélectionne un Chromium déjà installé.

```bash
npx playwright install chromium
node scripts/cert07-godot-import-browser.mjs
```

**Résultat local sous Chromium 158.0.8127.0.** La sonde a servi 160 requêtes de modules JavaScript localement. Elle vérifie la conversion dans une page isolée, sans interaction avec le Hub ni chargement de code distant.

- 2D. Le parent 31 conserve son enfant à la position composée (125, 250).
- 3D. Le pivot appartient au parent 50, position (192, 320), élévation 1. Le cube visuel de largeur 128 reste enfant du pivot.
- Script. La source GDScript est préservée dans les deux représentations et la liste originale reste vide. Omettre spin.gd provoque le rejet attendu.
- La sonde ne lance aucune scène Godot et ne valide ni le rendu GPU, ni l’exécution native de GDScript, ni l’interface de sélection de fichiers.

### Critère de décision pour Godot

La cible décrite dans [ARCHITECTURE.md](../ARCHITECTURE.md) reste à démontrer. Pour changer le statut, fournir une exécution navigateur identifiant le runtime Godot Web et la version du bridge, les états distincts Scene et Game en 2D et 3D, un seul propriétaire de la simulation, les échanges WarScript et WarNode, le retour exact à l’édition après Stop, la sauvegarde, la réouverture et l’export isolé. Le succès de la scène complexe historique ne certifie pas ces opérations sous Godot.

## Limites de portée

Les mesures de débit GPU, de mémoire et de charge Rapier relèvent de contrôles séparés. Le plafond de 128 agents dans [planGroupDestination](../js/core/nav-mesh-agent.js#L453-L458) concerne un ordre de formation. Le parcours de tous les corps dynamiques dans [stepPhysics3d](../js/core/physics-3d.js#L38-L59) concerne la simulation intégrée. Aucun des deux ne permet de déduire le nombre maximal d’objets affichables.
