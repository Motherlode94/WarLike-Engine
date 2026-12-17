# Référentiel Unity Spark — Engine, Editor et agents
Date : 2026-12-17. Statut : référentiel de conception et backlog, pas certification ni implémentation.

## Périmètre et provenance
Synthèse des rapports fournis par le propriétaire : audit comparatif Spark/WarLike, génération SUNSET COAST, inspection RISE OF EMPIRE, référentiel technique Unity Spark (101 types de composants recensés). Les observations sont déclarées par l'agent Spark, non vérifiées indépendamment. Spark utilise Unity mais sa surface Luau/JavaScript n'est pas celle de Unity Editor classique. Le rapport comparatif n'a pas consulté le dépôt WarLike ; les performances comparées ne sont pas mesurées. Aucun FPS mesuré dans Retro Overdrive '95 ; sa physique automobile n'a pas été exécutée dans le mode Play de cette session.

## Décisions et invariants
- Réutiliser les modules existants ; auditer avant de créer. Respecter AGENTS.md, WL-COMPAT-001, WL-SCOPE-001, WL-ENGINE-001, WL-GODOT-001 et WL-PR-005/006.
- Document de scène WarLike canonique, IDs stables, commandes communes à UI et agents. Un seul backend propriétaire de la simulation par session. Godot reste expérimental jusqu'à preuve de conformité Web ; pas de suppression prématurée du backend historique.
- Contrats runtime communs pour WarScript, JS/TS et WarNode ; C# local explicitement non portable tant que non certifié. Aucun gameplay de genre intégré au moteur.
- Le propriétaire dispose principalement d'un PC professionnel sous VPN pour des vérifications ponctuelles ; ne pas faire dépendre la certification technique de ses tests manuels. Respecter les restrictions professionnelles.
- Une compilation ou un test unitaire vert ne suffit pas pour déclarer une fonctionnalité jouable. Signaler toute preuve manquante.

## Observations Spark
API éditeur JS : spark.query, gameObject.getSceneObjectsSummary/get/getBounds/create/set/setParent, component.get/set/getDescriptors, asset.getModelSummary, observe.frame/errors/screenRect/worldToScreen, physics.raycast (jusqu'à 10 000 rayons par appel selon le rapport), script.outline/readFunction/getLines/search/patch/call/check, mesh.setGeometry/getTopology, input.click/scroll/keyPress, time.setTimeScale, scene.create/activate, prefab.create/apply/revert, stats.getMemoryBudget.
Runtime Luau : GameObject/Transform, cycle awake/start/update/lateUpdate/fixedUpdate, collisions et triggers, Physics.Raycast/Overlap/Sweep, CharacterController, CharacterAnimator/ModelAnimator, Navigation, Input, AudioSource, ParticleSystem. Les fonctions documentées ne sont pas toutes testées.
Perception ponctuelle par image et données structurées ; pas de vision continue. RISE OF EMPIRE : lecture de la hiérarchie, positionnement temporaire devant caméra, simulation souris/clavier en Play autorisé, timeScale 10. Les intérieurs jouables n'ont pas été vérifiés. 
SUNSET COAST : 17 points Catmull-Rom fermée, 1 020 échantillons, 310 sections à ~6 m, 1 859 m, 14 m de largeur, 13 meshes par couche, terrain adapté à la route, colliders concaves statiques, ligne centrale dupliquée dans CircuitManager. 428 objets, 274 MeshRenderers, tas éditeur 566 Mo déclarés. Générateur éphémère, pas de dévers, UV directes non vérifiées, pas de chunks. Script d'éditeur non transactionnel ; échec partiel possible.
Limites rapportées : pas de Terrain, LODGroup, Animator classique, AudioMixer, ReflectionProbe exposés dans l'inventaire ; cela ne signifie pas leur absence de Unity classique. CanvasScaler imposé, proxies GetComponent alloués, accès Play conditionnel, export auto-hébergé non confirmé. Mémoire WASM plafonnée selon rapport à 4 194 Mo ; seuils 2 936/3 775 Mo. Ces valeurs ne sont pas des objectifs WarLike.

## Backlog Unity de référence (auditer l'existant avant développement)
| Lot | Domaine | Critère de couverture |
|---|---|---|
| UNITY.REF.01 | GameObject/Component | IDs stables, descriptors typés, lecture/écriture persistante et runtime distinctes |
| UNITY.REF.02 | Transform | Local/world, matrices, reparentage sans saut, pivots, échelles |
| UNITY.REF.03 | Cycle de vie | Ordre documenté, événements, Play/Stop isolé, erreurs |
| UNITY.REF.04 | Prefabs | Instances, overrides, apply/revert, références et compatibilité |
| UNITY.REF.05 | Mesh | Mesh indexé, UV/normales/tangentes, topologie, extrusion/bevel/inset, validation |
| UNITY.REF.06 | Matériaux | PBR, instances, propriétés shader, graphes si justifiés |
| UNITY.REF.07 | Éclairage | Ombres, cascades, environnement, post-traitement, profils qualité |
| UNITY.REF.08 | Physique | Corps, joints, collisions, requêtes en lot, filtres, preuves Play/export |
| UNITY.REF.09 | Character Controller | Pentes, marches, sol, obstacles, plateforme mobile |
| UNITY.REF.10 | Animation | Handles stables, transitions, blend trees, root motion, IK, retarget, événements |
| UNITY.REF.11 | Navigation | Agents, surfaces, obstacles, liens, budgets et requêtes groupées |
| UNITY.REF.12 | Terrain | Terrain, relief, scatter, génération non destructive et contraintes |
| UNITY.REF.13 | UI | Anchors, pivot, layouts, rôles, scaler configurable, responsive |
| UNITY.REF.14 | Input | Clavier AZERTY/QWERTY, souris, manette, tactile, actions |
| UNITY.REF.15 | VFX | Particules, trails, paramètres, pooling, budgets |
| UNITY.REF.16 | Audio | Spatialisation, bus/mixage, événements, ressources |
| UNITY.REF.17 | Optimisation | LOD, instancing, batching, culling, chunks, mesures |
| UNITY.REF.18 | Mémoire | Budgets, alertes, libération, tests de fuite |
| UNITY.REF.19 | Scripts | Diagnostics, sandbox, budgets, debugger, contrat export |
| UNITY.REF.20 | Sérialisation | Migrations, sauvegarde, réouverture, export autonome et certification |

## Priorités transverses (propositions, non livrées)
| Lot | Priorité | Livrable |
|---|---|---|
| AI.AUDIT.01 | P0 | Inventaire Engine/Editor/MCP, matrice existant/partiel/absent/non testé, fichiers et preuves |
| CORE.CERT.01 | P0 | Contrats de scène et conformité backend historique/Godot prototype |
| CMD.01 | P0 | Bus typé partagé UI/agent, undo, journal |
| CMD.02 | P0 | Transactions atomiques, rollback et checkpoints |
| AI.SEC.01 | P0 | Authentification, scopes, isolation projet, approbations sensibles |
| AI.QUERY.01 | P0 | Filtres/projections/index, pagination, lecture 10k objets |
| AI.MCP.01 | P0 | MCP lecture seule, découverte capacités et maturité |
| AI.OBS.01 | P0 | Captures Scene/Game, erreurs, rectangles écran et visibilité |
| AI.PLAY.01 | P0 | Sessions isolées, pas fixe, graine, step, entrées et séries temporelles |
| AI.WRITE.01 | P0 | Écriture typée, diff dry-run, version attendue, autorisation et rollback |
| GEN.01 | P1 | Graphe de dépendances, jobs idempotents, hash/cache |
| GEN.02 | P1 | SplineAsset/ProfileAsset versionnés, édition et undo |
| GEN.03 | P1 | Extrusion générique, UV, repères à rotation minimale, largeur/roulis |
| GEN.04 | P1 | Chunks/LOD, invalidation locale, collision simplifiée, terrain et navigation synchronisés |
| QA.01 | P1 | Validateur flottement, collisions, accès, contraintes, faux positifs documentés |
| QA.02 | P1 | Profilage agent, budgets et benchmarks reproductibles |
| AI.VISION.01 | P1 | Object ID/depth buffers et inspection multi-angle |
| AI.MULTI.01 | P2 | Verrous à bail, conflits de versions, attribution |
| AI.AVATAR.01 | P2 | Présence visuelle facultative sans modifier le gameplay |

ROBUST existant : auditer et poursuivre hors connexion, autosave journal/snapshots, cache adressé par contenu, reprise après crash, imports non bloquants, export autonome. Sécurité en écriture avant exposition MCP, pas après.

## Générateur linéaire universel
Source unique : spline persistante (Catmull-Rom centripète/uniforme, Bézier, linéaire ; ouverte/fermée), profils réutilisables, courbes largeur/roulis, tags et règles. Rééchantillonnage adaptatif, distances XZ et 3D, UV par distance, meshes indexés, repères stables. Sorties dérivées : chunks/LOD, collision, empreintes terrain, zones d'exclusion scatter, requêtes runtime sample/project/curvature. Invalidation selon dépendances locales et soudures des voisins ; tenir compte des distances cumulées et changements de découpage. Pas de duplication manuelle des points dans les scripts. Même générateur pour route, rivière, rail, mur et autres infrastructures ; gameplay reste dans le projet. Cache par hash des entrées/version/graine ; déterminisme à vérifier sur plateformes cibles, sans promettre une identité binaire universelle.

## Certification et preuves
Pour chaque lot : inventaire initial, tests unitaires et intégration, navigateur réel avec backend identifié, interaction souris/clavier et tactile selon périmètre, captures avant/après, erreurs console, Play/Stop, sauvegarde/réouverture, export et régressions anciennes scènes. Tests physiques/animations en mouvement avec séries temporelles, pas uniquement images fixes. Benchmark CPU/GPU, p50/p95/p99, mémoire, draw calls, triangles, temps de chargement, matériel/navigateur, graine et scénario fixe, répétitions. Si GPU réel indisponible, le préciser ; ne pas extrapoler les FPS. Comparer à Spark uniquement avec protocole et scènes équivalentes. 
Scénarios : 100/500/1 000/5 000/10 000 objets pour éditeur ; 200/1 000/5 000 agents pour navigation selon budget ; circuit ~2 km pour génération ; scènes 2D/3D, collisions, prefab, animations, UI et export. Preuves reproductibles et anomalies résiduelles dans chaque PR. Aucun changement de runtime autorisé par ce document.
