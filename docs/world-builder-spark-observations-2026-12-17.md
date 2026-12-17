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
Obtenir le rapport réel du circuit montagneux : ordre terrain/route, bruit ou mesh, résolution, algorithmes et formules, altitudes, matériaux, normales, UV, ponts/tunnels, collisions, scatter, raycasts, graines, source unique des données, API Unity/Spark exactes et métriques. Distinguer native Unity, spécifique Spark, code généré, simulation et indisponibilité. Ne pas modifier le projet pendant cet audit. Le rapport n'est pas encore reçu au moment de ce commit.

## Certification avant intégration
Tester spline ouverte/fermée, fortes courbures, variations d'altitude, changements de profil, terrain plat/montagneux, jonctions, collision, absence d'intersections indésirables, cohérence navigation, UV, undo/redo, sauvegarde/réouverture, export autonome et modifications par agent autorisé. Mesurer durée de génération totale/locale, meshes, vertices, triangles, draw calls, mémoire CPU/GPU, frame time p50/p95/p99, erreurs géométriques. Comparer les résultats à une baseline reproductible ; signaler GPU logiciel et données manquantes. Tester les deux backends selon leur état de certification. Une capture ne suffit pas à valider un pipeline.

## Séquencement
1. Auditer les capacités existantes et dédoublonner les propositions.
2. Recevoir et vérifier le rapport montagneux de Spark.
3. Définir les contrats persistants et commandes.
4. Certifier un générateur linéaire minimal et générique ; élargir ensuite au terrain, raccords, scatter et streaming.
5. Certifier les usages dans des projets séparés, sans livrer de gameplay dans Engine.
Aucun déploiement, achat de GPU, modification du runtime ni ouverture de PR sans autorisation explicite. Cette note est documentaire.
