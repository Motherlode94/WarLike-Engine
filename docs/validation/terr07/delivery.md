# TERR.07 — Urbain, industriel et routes modulaires

Branche : `feat/terr07-urban-surfaces-20261211`. Dépendances : TERR.05 et TERR.06 ; aucun changement Cloudflare/R2. Publication en branche, sans nouvelle PR.

| Ressource propre au lot | Nombre |
|---|---:|
| Profils de surface | 15 |
| PNG PBR, 512 et 256 px (Albedo, Normal OpenGL, Height, ORM) | 120 |
| Atlas PNG, top-down / isométrique / swatches latéraux, 64 et 32 px/m | 6 |
| Frames par résolution | 324 |
| Échantillons GLB de matière | 30 |
| Modules GLB de route non marquée | 32 |
| Marquages GLB indépendants | 4 |
| Représentations PNG des routes et marquages, top / iso × 64 / 32 px/m | 144 |
| Albedos RGBA séparés des marquages | 4 |
| Total GLB | 66 |
| Total PNG, atlas compris | 274 |
| Fichiers de ressources | 350 |
| Taille exacte des ressources | 25 536 216 octets |

Surfaces : asphalte neuf/usé/fissuré, béton industriel/endommagé/portuaire, pavés, sol d’entrepôt, ballast, gravier industriel, terre de chantier, sol chargé de rouille, asphalte d’aéroport, piste ocre et accotement. Trois familles de transitions à 16 raccords : asphalte/accotement, béton/gravier et piste/accotement. Les sols ne contiennent ni bâtiments, végétation volumétrique, véhicules, obstacles ou ombres d’objets extérieurs.

Les routes couvrent les 16 masques cardinaux, pour l’asphalte et la terre ocre. Module carré de 6 m, chaussée de 3,36 m, 18 triangles par GLB ; géométrie plane, aucune bordure physique ni collision ajoutée. Quatre marquages séparés : ligne blanche discontinue, ligne d’arrêt, passage piéton, ligne jaune. Les PNG optimisés gardent l’empreinte d’affichage des maîtres : 6 m à 64 unités/m, sources top 384/192 px, iso 768×384 / 384×192 px. Aucun réseau routier, trafic ou règle de jeu.

Atlas : 108 frames par projection, 648 représentations au total, 324 identifiants de frame partagés entre les deux résolutions. Top/side maîtres 272×1 836 px, iso maître 528×1 836 px ; top/side optimisés 144×972 px, iso optimisé 272×972 px. Les vues latérales sont des échantillons de matière, pas des tuiles de plateforme complètes. ORM contient AO/Roughness/Metallic ; Height reste une donnée disponible, sans déplacement géométrique automatique.

## Intégration et fichiers

Collections générées `js/assets/warlike-urban-surfaces.js`, `warlike-urban-surfaces-2d.js`, `warlike-road-modules.js`, `warlike-road-modules-2d.js`. Index modulaire, `js/core/player-modules.js` et `runtime-files.json` régénérés ; aucun enregistrement manuel redondant, aucun bundle commité. Générateurs : `scripts/assets/terr07-urban.json`, `terrain-surface-families.py`, `terrain-road-modules.py`. L’export sélectionne les sprites utilisés et les textures PBR partagées des seuls modèles utilisés. Aperçus WebP empaquetés avec leurs index ; planches originales jointes dans chaque collection. La correction des aperçus TERR.05 est reprise sur cette branche.

## Vérifications réellement exécutées

- 12/12 tests ciblés atlas/PBR/routes/miniatures et 30/30 tests de compatibilité export, catalogue et TileMap ; types réussis.
- 120 PNG PBR vérifiés : hashes, dimensions, longueurs des normales (erreur maximale 0,00664), bordures opposées exactes. Six atlas vérifiés avec UV, extrusion et raccords de transition. Hashes des 144 PNG routiers, GLB et textures partagées vérifiés ; tous les raccords cardinaux compatibles ont les mêmes pixels de bord à 64 et 32 px/m.
- Chromium : 6 contrôles pour les atlas et trois matières PBR représentatives. Aperçus, vrai glisser-déposer, peinture souris, Scene/Play/Stop, sauvegarde/réouverture et véritables ZIP 2D et 3D exécutés. Empreinte de pixels 2D identique ; aucun diagnostic matériau/WebGL ni requête terrain en échec.
- Chromium routes : 3 contrôles supplémentaires. Dépôt réel d’une route optimisée de 6 m, grille de neuf raccords avec marquage indépendant dans Scene/Play/export ; empreintes des images identiques. Sélection des modèles dans Project Assets ; chargement PBR et alpha en Scene/Play et ZIP Web hors ligne. L’export contient exactement les dix GLB routiers utilisés et l’albedo du marquage, avec les PBR urbains partagés.

Rapports JSON, journaux et douze captures réelles dans ce dossier. Le profil de rendu des tests PBR est `legacy`, ombres désactivées, Chromium/SwiftShader à 1 200×800. Ces observations ne constituent pas une certification générale de tous les profils graphiques ou matériels. Pas de nouveau passage de suite complète pour ce lot : les tests ciblés et de compatibilité listés sont les vérifications exécutées.

## Limites et préparation

Gaia 2D utilise le TileMap partagé ; Gaia 3D conserve son pipeline de couleurs de sommets et n’applique pas encore ces PNG en splat/PBR. Les routes sont des surfaces modulaires à angles droits, pas l’outil spline Gaia ni des infrastructures ferroviaires physiques. Les ressources d’aéroport et de port sont des sols, sans infrastructures incrustées. Pas de test de charge massive ni de mesure mémoire GPU sur matériel cible ; les dimensions décodées des atlas sont disponibles dans leurs métadonnées. Le support GLB plat amélioré est développé séparément dans #721, sans épaissir les modèles pour contourner le moteur. Lot prêt à revue et intégration après ses dépendances, avec ces limites explicites.

[Planche des surfaces](../../../assets/free/warlike/urban-surfaces/contact-sheet.webp) · [Planche des routes](../../../assets/free/warlike/road-modules/contact-sheet.webp)
