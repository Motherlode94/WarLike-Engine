# World Builder — capitalisation des expérimentations Spark
Date : 2026-12-17. Statut : observations et spécification de recherche, pas une certification du moteur.

## But
Utiliser des jeux expérimentaux indépendants dans Spark pour identifier des capacités génériques à renforcer dans WarLike Engine et Editor. Aucun gameplay de genre dans le moteur. Respecter AGENTS.md, le gel de nouveaux genres, WL-GODOT-001 et la compatibilité des projets existants. Ne pas dupliquer B01/B02, GEN, UNITY.REF ou les lots TERR : auditer et rapprocher les capacités existantes avant implémentation.

## Observations et provenance
- SUNSET COAST, Retro Overdrive '95 : rapport de Spark du 17 décembre. Il décrit 17 points de contrôle fermés, Catmull-Rom uniforme, 1020 échantillons denses, 310 sections espacées d'environ 6 m, longueur annoncée 1859 m, largeur 14 m. Profil extrudé suivant tangente XZ, sans dévers déclaré. 13 meshes de piste par matériau, 3 meshes de terrain, colliders statiques concaves. Ces nombres sont déclarés par Spark, non remesurés dans WarLike.
- Le rapport décrit un générateur éphémère, une polyline runtime dupliquée dans CircuitManager, et une adaptation du terrain au tracé. Pas de spline éditable persistante ni de découpage en chunks démontrés ; UV et performances non certifiées.
- Captures du menu et du départ : palette néon cohérente, UI 2D et scène 3D, podium lumineux, HUD, minimap, huit participants annoncés. Indicateur Spark en Play visible. Aucune preuve de course complète, de FPS ou de fonctionnement de tous les modes.
- Capture du circuit montagneux : ruban routier continu en apparence, virages en S, relief polygonal, rivière/ravin, marquages et vibreurs. La méthode exacte de génération, les raccords verticaux, ponts et tunnels, les collisions et la jouabilité restent à confirmer. Ne pas transposer les chiffres de SUNSET COAST à ce circuit.
- W3D : comparaisons visuelles de modèles glTF et de LOD légers, silhouette souvent préservée mais facettage visible sur Duck ; écart apparent dans TextureSettingsTest. Pas de certification d'inférence IA ni de LOD basée sur les seules captures.
- Prochains laboratoires indépendants : plateforme Slime 2D (sprites, animation, physique, tilemaps, caméra), horreur 2D avec screamers (lumière, occlusion, audio, perception, événements, options de confort). Simulation de vie : piste exploratoire, non priorisée. Ne pas intégrer les jeux eux-mêmes au dépôt Engine.

## Contrat cible World Builder
Proposition indépendante du backend, après audit des modules actuels.
| Domaine | Capacité à étudier |
|---|---|
| WB.SPLINE | Courbes ouvertes/fermées, IDs stables, tangentes, arc-length, édition interactive, largeur, profil, altitude, dévers |
| WB.TERRAIN | Heightfield/mesh, relief, couches de matériaux, pentes, biomes, modifications locales, raccords |
| WB.PROFILE | Extrusion de profils paramétrés, chaussée, rails, sentiers, tranchées, rivières, bordures ; UV continues |
| WB.CONFORM | Interaction terrain-tracé, dégagement, remblais/talus, raccords, limites de pente/courbure, intersections |
| WB.STRUCTURE | Segments de pont/tunnel explicites ; ne pas supposer leur détection automatique déjà disponible |
| WB.SCATTER | Distribution déterministe, exclusion, pente, raycast au sol, distances minimales et règles de biome |
| WB.DERIVED | Source unique du tracé ; meshes, colliders, navigation, marqueurs et données de distance dérivés ; aucune règle de course dans Engine |
| WB.STREAM | Chunks et invalidation locale, LOD, culling, instancing, budgets mémoire et chargement |
| WB.EDITOR | Gizmos, inspector, commandes atomiques, undo/redo, sauvegarde, régénération locale, overrides manuels |
| WB.AGENT | Requêtes spatiales, captures, IDs visibles, validation, dry-run, patch versionné, tests en Play isolé |

Les identifiants WB ci-dessus servent au classement de cette note, pas à ouvrir dix lots redondants. Les rattacher à B01/B02, UNITY.REF, GEN, AI et TERR après AI.AUDIT.01.

## Données et invariants proposés
Document procédural versionné : seed, repère et unités, points de contrôle identifiés, paramètres d'interpolation, profil par segment, modificateurs de terrain, règles de scatter, exclusions, overrides, version de générateur et hashes des sorties. Les meshes dérivés ne remplacent pas la source éditable. Toute opération d'édition via command bus et historique ; Play clone l'état ; export fonctionne sans agent connecté.

Échantillonner à distance régulière avec tolérance adaptative de courbure ; conserver une base locale cohérente le long du tracé ; gérer explicitement les jonctions et la couture fermée. Générer les dérivés à partir de la même révision. Contrôler dégagement, pente, intersections involontaires et raccords de chunks. Pour les ponts/tunnels, définir des modes de segment et empêcher le terrain de combler leur volume réservé. Mesurer les modifications locales et les conflits avec les overrides, sans effacer silencieusement les modifications manuelles.

## Audit complémentaire demandé à Spark
Obtenir le rapport réel du circuit montagneux : ordre terrain/route, bruit ou mesh, résolution, algorithmes et formules, altitudes, matériaux, normales, UV, ponts/tunnels, collisions, scatter, raycasts, graines, source unique des données, API Unity/Spark exactes et métriques. Distinguer native Unity, spécifique Spark, code généré, simulation et indisponibilité. Ne pas modifier le projet pendant cet audit. Rapport reçu après la rédaction initiale : voir addendum ALPINE RUSH ci-dessous.

## Certification avant intégration
Tester spline ouverte/fermée, fortes courbures, variations d'altitude, changements de profil, terrain plat/montagneux, jonctions, collision, absence d'intersections indésirables, cohérence navigation, UV, undo/redo, sauvegarde/réouverture, export autonome et modifications par agent autorisé. Mesurer durée de génération totale/locale, meshes, vertices, triangles, draw calls, mémoire CPU/GPU, frame time p50/p95/p99, erreurs géométriques. Comparer les résultats à une baseline reproductible ; signaler GPU logiciel et données manquantes. Tester les deux backends selon leur état de certification. Une capture ne suffit pas à valider un pipeline.

## Séquencement
1. Auditer les capacités existantes et dédoublonner les propositions.
2. Exploiter le rapport montagneux reçu ; reproduire ses mesures et vérifier les limites.
3. Définir les contrats persistants et commandes.
4. Certifier un générateur linéaire minimal et générique ; élargir ensuite au terrain, raccords, scatter et streaming.
5. Certifier les usages dans des projets séparés, sans livrer de gameplay dans Engine.
Aucun déploiement, achat de GPU, modification du runtime ni ouverture de PR sans autorisation explicite. Cette note est documentaire.

## Addendum — ALPINE RUSH, rapport Spark reçu le 17 décembre 2026
Source : audit fourni par le propriétaire dans la conversation, réalisé en lecture seule par Spark. Données rapportées par Spark, pas de mesure indépendante dans WarLike. Le rapport complémentaire annoncé plus haut est désormais reçu ; les limites de vérification ci-dessous remplacent le statut d'attente.

### Algorithmes effectivement décrits
- Route d'abord : 17 points XYZ, Catmull-Rom uniforme fermée, 60 échantillons par segment, longueur cumulée en XZ, rééchantillonnage à 6 m, 320 sections pour 1920 m. Altitudes des points 0–44 m. Largeur 14 m, aucun dévers. Courbure approximée par -cross(T[i-3], T[i+3])/36 ; seuils 1/170 pour vibreurs et maxima au-dessus de 1/140 pour panneaux. Écart minimal annoncé 61 m entre échantillons non voisins, pente maximale 9,1 % ; aucun contrôle systématique de rayon minimal.
- Terrain : grille de 20 m, emprise du tracé +280 m par côté, 2862 quads. Hauteur naturelle nat(x,z)=max(4,28+30*sin(0.008*x+1)*cos(0.006*z)+18*sin(0.011*(x-z))+12*cos(0.02*x+0.013*z)). h0=nat+0.6*yr, où yr est l'altitude de l'échantillon de route le plus proche. Recherche brute sur un échantillon sur deux. Pour d<24 m, h=yr-1 ; pour 24<=d<70, f=smoothstep((d-24)/46), h=(yr-1)*(1-f)+max(h0,yr-1)*f ; sinon h=h0. Le ravin imposé manuellement (abs(z-122)<28, -320<x<-20) écrase la hauteur à -18 m, interpolation de bordure 28–48 m. Ne pas traiter ces paramètres de démo comme valeurs universelles.
- Matériaux par quad : neige si moyenne des quatre hauteurs >62 ; sinon roche si amplitude >14 ou moyenne <-5 ; sinon herbe. Trois meshes, un par matériau, normals plates calculées par Spark, sans UV ni chunks ; colliders concaves. L'échantillonnage de la surface réelle doit remplacer la simple vérification des sommets pour garantir la séparation route/terrain.
- Extrusion : P(i,a,h)=S_i+R_i*a+(0,h,0), R_i=(Tz,0,-Tx). Quads de profil triangulés. Chaussée ±7 m ; accotements ±7 à ±12, h=-0.06 ; barrières ±12 à ±12.6, h=-0.6 à 1 ; talus ±12.6 à ±15, h=-0.6 à -2.5. Vibreurs alternés, marquages et tablier séparés. Pont de 11 sections (66 m), ravin explicite et 8 piliers ; rivière quad y=-16. Pas de détection automatique des ponts/tunnels, pas de UV sur la route. Le tunnel de SUNSET COAST est une plage choisie manuellement, profil intérieur six points, murs ±12 m, voûte 8.5 m.
- Scatter : Park-Miller seed 4321, seed=(seed*16807) mod (2^31-1). Sapins à 18–68 m du tracé, rejet si distance au centre <17 m ou ravin ; 90 cibles/220 essais, échelles 0.8–1.6 ; rapport de scène 92 objets partageant le mesh sapin (ne pas confondre cible et comptage). Raycast descendant depuis y=400, position au point touché moins 0.1 m. Pas de limite de pente ni de distance minimale entre sapins. Panneaux extérieurs des pics de courbure, exclusion de la piste/ravin. Pas de colliders de décor.
- Source unique absente : géométrie figée, TrackData_AlpineRush (320 points), minimap et grille dupliqués. CircuitManager.locate() calcule progression, checkpoints et écart latéral ; ces règles de course restent dans le projet de jeu. Engine doit fournir des primitives génériques de distance, projection et marqueurs paramétrés.
- APIs déclarées : spark.mesh.createShape/setGeometry/setFaceUvSettings/getInfo, spark.physics.raycast, spark.prefab.create, spark.environment.set, spark.level.check, spark.observe.frame. Composants identifiés par Spark comme natifs Unity : MeshFilter, MeshRenderer, MeshCollider, BoxCollider, Rigidbody, Physics.Raycast, Light, Camera. Terrain natif non exposé dans Spark ; ne pas en conclure une absence dans Unity classique.

### Mesures et limites
962 objets, 589 MeshRenderer, 6 MeshCollider concaves, 8 BoxCollider et Rigidbody, 1 lumière, 3 systèmes de particules. Terrain 2862 quads (~5724 triangles), route et couches ~6100 quads (~12200 triangles), 73 matériaux dans le projet. Tas éditeur 778 Mo ; estimation jeu publié 408 Mo sur budget mobile annoncé 1024 Mo. FPS, frame time, draw calls, mémoire GPU et durée précise de génération non mesurés. Pas d'instancing GPU, LOD, chunks ou streaming rapportés ; maillages partagés et culling Unity. Aucun benchmark Play dans cet audit. Les captures ne certifient pas l'absence de pénétration du terrain, les collisions ou la conduite.

### Leçons transférables
- Remplacer recherche brute par index grille/BVH et projection sur segments ; tester courbure/pente sur la géométrie réelle, pas seulement les points.
- Préserver une source persistante paramétrique. Générer mesh indexé, normales et UV, collisions, navigation et autres dérivés à partir d'une même révision. Traiter joints et coutures.
- Heightmap tuilée (256² proposée par Spark), chunks 64–128 m comme hypothèses à benchmarker, invalidation locale des segments et marges terrain, cache par hash, overrides rejouables, Undo/Redo.
- Déblai/remblai et talus explicites ; détecteur pont/tunnel par différence altitude route/terrain (seuils 6/8 m proposés, non implémentés ni universels), modes manuels et validation géométrique.
- Scatter Poisson-disk ou autre distribution contrôlée, limites de pente, raycast, zones interdites, vérification des intersections. Contrôles sur objets flottants, enterrés, hors limites et faux positifs AABB. Spark rapporte des palmiers flottant jusqu'à 13.8 m et des erreurs d'axes/placement corrigées via captures et requêtes : transformer ces erreurs en tests.
- Réduire les sommets dupliqués lorsque compatible avec coutures UV et normales ; tester budget matériaux et colliders. Pas de promesse de gain sans mesure.
- Séquence proposée : L1 spline/arc-length ; L2 extrusion/UV/normales ; L3 heightmap/empreintes/talus ; L4 pont/tunnel ; L5 chunks/LOD/colliders ; L6 scatter/index ; L7 validateur/éditeur ; L8 agent. Rattacher aux lots existants plutôt que créer des doublons. L'objectif de régénération locale <100 ms suggéré par Spark doit être évalué sur baseline matérielle ; 10000 points de test terrain ne constituent pas une garantie exhaustive.
