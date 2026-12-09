# TERR.01 — Campagne européenne — Contrat de production

Statut : cadrage technique, aucun terrain artistique livré ni certification effectuée.

## Objectif
Produire le premier environnement original WarLike, modulaire et éditable, sans gameplay prédéfini. La référence artistique est ENV.01, campagne européenne : champs irréguliers, prairies, collines douces, fossés, chemins ruraux et rivière sinueuse. Pas de diorama ni de carte RTS imposée. L'échelle est métrique. Les concepts visuels restent des références, et non des données de relief validées.

## Réutilisation obligatoire
- `js/core/gaia-terrain-generator.js` : relief déterministe, graines, presets hills/valley, érosion, peinture.
- `js/core/gaia-terrain-sculpt.js`, `gaia-terrain-refinement.js`, `gaia-terrain-physics.js` : édition du heightfield, collision, requêtes de hauteur.
- `js/core/gaia-world-import-preview.js` : inspection avant import.
- `js/core/gaia-road-spline.js`, `gaia-road-grading.js`, `gaia-road-junctions.js` : routes indépendantes, nivellement local.
- `js/core/gaia-water.js`, `gaia-water-tools.js` et `gaia-scatter.js` : eau et placement indépendant.
- Voir `docs/world-builder-gaia-p0-roadmap.md`. Aucun second moteur de terrain.

## Contrat des ressources
1. Gemini : A concept complet, B terrain seul, C vue verticale 90° de la même géographie, D références de matériaux et modules. Validation artistique avant le biome suivant.
2. Terrain natif : produire de vraies hauteurs numériques et leur étendue physique ; utiliser le schéma existant `warlike.terrain.heightfield.v1`, emballé si nécessaire dans `warlike.gaia.world.v1`. Le code actuel accepte 1 à 16 tuiles, une résolution entière de 2 à 257 par tuile ; le lecteur de fichiers Gaia limite les entrées à 24 MiB. Ne pas modifier ces limites sans étude et tests.
3. Matériaux : textures raccordables, albedo sans éclairage incrusté, normal/roughness si pertinents, échelle métrique et transitions cohérentes. Séparer la peinture de surface et les données de hauteur.
4. Routes, ponts, eau, végétation, bâtiments et accessoires interactifs restent indépendants et modifiables. Un chemin peint peut servir de référence de sol mais ne remplace ni la géométrie ni les données de navigation d'une route.
5. Les représentations 2D et 2.5D se dérivent de la même géographie ; aucune heightmap déduite d'une image grise n'est déclarée valide sans mesure.
6. Catalogue : identifiants stables, dimensions réelles, provenance des sources, manifestes et SHA-256. Utiliser les ressources existantes conformes ; éviter les doublons. Asset Stores est un dépôt distinct : synchronisation et budget Pages/R2 à vérifier avant mise en ligne.

## Critères d'acceptation
- Importer un terrain valide et rejeter les données invalides sans perte de projet.
- Vérifier les coordonnées, l'échelle, les jonctions entre tuiles, les hauteurs et collisions.
- Modifier le relief et la peinture, annuler/rétablir, sauvegarder/réouvrir sans perte.
- Placer et déplacer les éléments indépendants ; vérifier la route, le relief et la surface navigable.
- Comparer Editor, Play et Export Web en navigateur ; vérifier les ressources exportées et l'absence de requêtes manquantes.
- Tester la compatibilité des projets existants et la consommation mémoire. Les LOD sont un chantier générique distinct ; ne pas prétendre qu'ils sont utilisés en runtime sans preuve.

## Coordination
Claude 3D produit les ressources modulaires après validation du concept ; Claude 2D/2.5D produit les variantes et la synchronisation Store ; ChatGPT intègre les données dans Gaia ; WQI.01 effectue la certification indépendante. Le catalogue TERR.01–40 reste une feuille de route, pas un inventaire de ressources livrées. Aucun nouveau genre, scénario de jeu ou PR sans autorisation explicite. Respecter AGENTS.md.
