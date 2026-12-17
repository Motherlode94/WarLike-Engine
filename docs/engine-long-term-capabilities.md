# WarLike Engine — stratégie de capacités à long terme
Date : 2026-12-17. Statut : proposition de roadmap, aucun lot déclaré livré.

## Objectif
One Engine. Unlimited Worlds. Donner aux créateurs humains et agents IA les moyens de créer, inspecter, tester, optimiser, exporter et jouer, depuis un navigateur ou un poste local. Priorité à la stabilité, à la mesure et à la réutilisation des systèmes existants. Les expériences Unity Spark (RTS, circuit Catmull-Rom, contrôle Play) et W3D (inspection glTF et LOD) constituent des références externes, pas des preuves de parité ou de performance WarLike. Voir également le référentiel Spark proposé dans PR #865 ; cette roadmap reste autonome si cette PR n'est pas encore fusionnée.

## Gouvernance et dépendances
Respecter AGENTS.md et ARCHITECTURE.md, notamment WL-GODOT-001, WL-COMPAT-001, WL-SCOPE-001, WL-ENGINE-001, WL-QUALITY-001, WL-PR-005/006. Aucun nouveau genre, gameplay, démo ou kit de jeu dans le moteur pendant le gel. Ne pas dupliquer les lots GODOT, ED.UI, ED.SC, ROBUST, UNITY.REF, AI.AUDIT, CMD, AI.*, GEN, QA, SPLINE ou I3D déjà définis : audit de correspondance et preuves avant création de nouvelles PR. Un seul propriétaire du runtime par session ; Godot cible expérimentale jusqu'à certification, backend historique maintenu. Contrats stables indépendants du backend. WarScript, WarNode et JS/TS convergent vers des contrats communs sans casser les projets ; C# local signalé non portable si applicable. Agents et UI empruntent les mêmes commandes. Ne pas rendre les tests dépendants du PC professionnel sous VPN du propriétaire. Ne pas contourner les politiques de sécurité des postes ou réseaux.

## Horizon A — Fondations P0
| Domaine | Capacité cible | Sortie mesurable |
|---|---|---|
| A01 | Audit des modules Engine/Editor/MCP et matrice API/maturité | Inventaire code, tests, documentation, gaps, doublons |
| A02 | Contrat de scène et migrations | IDs, références, transformations et données préservés après aller-retour |
| A03 | Backend et bridge Godot | Conformance 2D/3D, Play/Stop, export, performances comparées ; rollback |
| A04 | Command bus typé, undo/redo et transactions | Annulation atomique après faute injectée ; journal rejouable |
| A05 | Sécurité des projets et agents | Auth, scopes, séparation des projets, approbation des opérations sensibles, audit |
| A06 | Robustesse offline | Cache, journal, autosave, restauration, migration et export autonome testés |
| A07 | Performance budgets | Frame time p50/p95/p99, mémoire CPU/GPU, draw calls, chargement, profils qualité |
| A08 | Éditeur fluide | Virtualisation, Inspector diff, picking spatial, import non bloquant, isolation Scene/Game |
| A09 | Tests réels et diagnostics | CI, navigateur, traces, captures, export et tests de régression ; absence de GPU signalée |
| A10 | API de scripts | Contrats communs, diagnostics, sandbox, limites, lifecycle, inspecteur des états |
| A11 | Accessibilité et faible puissance | Clavier, tactile, manette, UI responsive, mode léger, latence et réseau dégradé |
| A12 | Ressources | GLB/glTF, références stables, cache content-addressed, provenance, licences, validation |

## Horizon B — Outils de création et runtime P1 (après fondations requises)
| Domaine | Capacité cible | Critère de sortie |
|---|---|---|
| B01 | Spline/Profile/Linear Generator générique | Catmull-Rom/Bézier, édition persistante, largeur/roulis, UV, invalidation locale, sortie synchronisée rendu/collision/navigation |
| B02 | Terrain et environnements Gaia | Relief, splat/PBR, empreintes, scatter par contraintes, streaming, eau, végétation, contrôle de budgets |
| B03 | Mesh authoring et interop Modeliser | Mesh indexé, normals/tangents/UV, opérations topologiques, undo, export GLB |
| B04 | Pipeline W3D/Library/Asset Stores | Provenance, masters préservés, LOD bornés par erreur, validation réelle des matériaux et import/Play/export |
| B05 | Animation | Handles stables, transitions, blend trees, root motion, IK, retarget, sockets, événements, inspection de poses |
| B06 | Physique | Colliders, joints, casts/overlaps batch, character controller, contraintes, debug, stabilité |
| B07 | Navigation | Surfaces/liens/obstacles, path requests groupées, crowd, navigation multicouche, outils de formation génériques |
| B08 | Rendu | PBR, IBL, ombres, culling, instancing, LOD, imposteurs, profiling, fallback matériel |
| B09 | UI | Layout, anchors, pivot, styles par rôles, scaler réglable, focus, accessibilité, diagnostic de débordement |
| B10 | VFX et audio | Particules, trails, pooling, spatialisation, bus et budgets |
| B11 | Scènes et ressources | Additive, streaming par cellules, références et préchargement, libération mémoire |
| B12 | Prefabs | Overrides, apply/revert, dépendances, instances et variantes si validées |
| B13 | Outillage de données | Schémas typés, tables, paramètres, événements, graphes, inspecteurs et validation |
| B14 | Export et portabilité | Web autonome, assets empaquetés, contrôles de compatibilité et diagnostics pré-build |

## Horizon C — WarLike Agent SDK et certification autonome
Priorité P0 pour lecture, sécurité, observation et tests ; P1/P2 pour extensions. Transport MCP/local/API versionnée derrière passerelle, sans exposer de secrets ni accès arbitraire au système.
| Lot | Contrat cible |
|---|---|
| C01 | Découverte des capacités et maturité par backend |
| C02 | Requête structurée paginée, IDs stables, projections, index |
| C03 | Captures Scene/Game, contrôles caméra, screenRect/worldToScreen, visibilité |
| C04 | Écriture typée, dry-run, diff sémantique, révision attendue, transaction, rollback |
| C05 | Play isolé : start/stop/step, temps fixe, graine, entrées clavier/souris/manette/tactile |
| C06 | Sondes runtime, séries temporelles, erreurs, événements, Animator et physique |
| C07 | Scripts : outline/search/patch/check, diagnostics avant commit, limites et récupération |
| C08 | Jobs idempotents, checkpoints, progression, annulation et cache par hash |
| C09 | Validateur de niveau : flottement, collisions, accessibilité, zones d'exclusion, faux positifs |
| C10 | Perception sémantique : image + IDs visibles, profondeur, masques autorisés, inspection multi-angle |
| C11 | Tests déclaratifs, replays, divergence et bisection ; déterminisme mesuré par backend |
| C12 | Profiler agent, estimation de coût et budgets, rapport avant/après |
| C13 | Collaboration : baux, conflits optimistes, attribution, séparation des sessions |
| C14 | Présence visuelle facultative : curseur/agent dans Scene View, activité, reprise de main |

Contrats illustratifs non implémentés : scene.query(filter, projection), command.preview/execute, transaction.commit/rollback, observe.capture(camera, layers), play.step(n), play.record(selectors), script.patch(expectedHash), jobs.cancel/resume. Toute écriture passe par les commandes WarLike, jamais une mutation sauvage du backend. Un agent ne peut pas déclarer ses propres tests réussis sans preuves. Les budgets de temps/mémoire et les sessions humaines sont respectés.

## Horizon D — WarLike AI Playground (P2/P3, plateforme externe au moteur)
Objectif : humains et agents autorisés jouent ensemble, en coopération ou compétition, sans confondre l'agent développeur avec le joueur. Direction proposée : WarLike Gaming accueille le portail, Server gère sessions/autorité, MCP connecte les agents, Engine expose uniquement des primitives génériques de jeu et d'observation. Aucun jeu de genre préfabriqué dans Engine ; les règles, cartes, objectifs, factions, courses et scoring appartiennent aux projets.
| Lot | Fonctionnalité |
|---|---|
| PLAYGROUND.01 | Identité explicite humain/agent, consentement, salons et sessions privées |
| PLAYGROUND.02 | Contrat observation/action versionné, tick et actions autorisées |
| PLAYGROUND.03 | Vue joueur, informations filtrées selon les règles (brouillard de guerre, états privés) |
| PLAYGROUND.04 | Multijoueur humain/IA, serveur autoritaire, synchronisation et reconnexion |
| PLAYGROUND.05 | Communication, modération et contrôle utilisateur |
| PLAYGROUND.06 | Arbitrage, quotas, anti-triche, aucun accès aux scripts/éditeur/état caché en compétition |
| PLAYGROUND.07 | Spectateur, replay, journaux et arrêt immédiat |
| PLAYGROUND.08 | Classements et tournois facultatifs, reproductibilité et équité |
| PLAYGROUND.09 | Adaptateurs MCP et clients locaux/distants, autorisation explicite par session |
| PLAYGROUND.10 | Environnements de benchmark externes, perception, stratégie, coopération, contrôle |
| PLAYGROUND.11 | Actions à cadence adaptée aux agents lents ; latence, timeout et fallback déclaré |
| PLAYGROUND.12 | Portail communautaire, publication et permissions, contrôle des coûts |

Séparation des rôles : authoring (droits d'édition), QA (instrumentation de test), player (observation et actions limitées), spectator (lecture filtrée). Aucun droit implicite d'un rôle à l'autre. Mode joueur = commandes autorisées par le jeu, pas de modification de code ni de sauvegarde. Pas d'affirmation que ChatGPT, Claude ou Gemini peuvent déjà jouer ensemble : accès effectif, permissions et compatibilité restent à démontrer. Pas d'automatisation de coûts, publication ou réseau externe sans autorisation. Les données de sessions ne sont pas transmises à un fournisseur sans consentement. Prévoir arrêt, délais, limitation du débit et révocation.

## Horizon E — Innovations après certification P2/P3
- Génération procédurale avec provenance, règles modifiables, constraints et cache de dérivés ; génération de scènes structurées plutôt qu'objets isolés.
- Graphe de tâches et dépendances, recomposition incrémentale, estimation préalable de mémoire et coût, reprise après interruption.
- Validation visuelle assistée par IA, comparaisons par caméra reproductible, tests temporels plutôt que captures seules.
- Outils de simulation accélérée/headless, replay instrumenté, scénarios de tests data-driven et recherche de régressions.
- Workers/WASM pour tâches CPU mesurées, WebGPU expérimental avec fallback, aucune migration technologique sans benchmark.
- Pipeline artistique multi-logiciels à formats stables : GLB, manifestes, assets versionnés, audio et animation portables.
- Collaboration locale/cloud facultative, sessions isolées, stockage par contenu, contrôle de coûts, permissions et audit.
- SDK et plugins versionnés, documentation générée des schémas, exemples minimalistes et suites de conformité ; éviter API instables et plugins privilégiés par défaut.

## Certification — critères communs
Documenter versions, backend, appareil, navigateur, GPU réel ou logiciel, scénario, résolution, graine, pas fixe, répétitions et médiane/p95/p99. Comparer à baseline avant/après, ne jamais confondre test de compilation et validation jouable. Couvrir éditeur 100/500/1000/5000/10000 objets ; navigation 200/1000/5000 agents selon budgets ; modèles réels GLB, animation et LOD ; spline ouverte/fermée, terrain et courbures ; UI responsive et entrées ; Play/Stop, sauvegarde/réouverture, export autonome ; concurrence et erreurs injectées. Tester les anciens projets, les échecs et la récupération. Conserver preuves de captures, logs et métriques. Les objectifs chiffrés de performance seront fixés après baseline, pas inventés.
 
## Séquencement
A01 avant toute extension redondante ; A02-A05 avant écriture agent ; A03 et A09 avant bascule Godot ; C01-C07 avant génération autonome complexe ; B01-B04/C08-C12 après fondations correspondantes ; D01-D12 après contrats de simulation et sécurité, dans les dépôts compétents. Corrections P0 et CI rouges prioritaires. Chaque lot doit avoir un propriétaire, une branche, critères d'acceptation et limites. Respect du plafond de cinq PR et autorisation explicite avant ouverture. Ce document n'autorise ni modification de runtime, ni déploiement, ni achat GPU, ni fusion.
