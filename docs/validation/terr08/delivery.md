# TERR.08 — Littoraux et zones humides

Branche : `feat/terr08-coastal-surfaces-20261211`, basée sur TERR.07. Ressources : **14 profils, 112 PNG PBR, 28 GLB plans et 6 atlas PNG ; 360 frames par résolution, 720 représentations au total ; 15 139 497 octets, 151 fichiers**. Les nombres et tailles sont détaillés dans `delivery.json`.

Surfaces originales : sable sec/humide/tropical, galets, roche côtière, fond marin peu profond, sédiments marins, boue de mangrove, sol marécageux, rivage lacustre, berge fluviale, argile humide, limon organique et gravier de plage. Aucun bâtiment, objet extérieur, arbre, ombre portée ou eau photographiée dans les sols. Les reliefs physiques restent indépendants.

## Formats et intégration

PBR : Albedo, Normal OpenGL, Height et ORM (AO/Roughness/Metallic), à **512 et 256 px**. Les plans ont exactement zéro épaisseur dans leur géométrie ; les dimensions sources nulles sont explicites dans le catalogue. Le prefab non collisionnant conserve une petite dimension de manipulation pour l’éditeur, sans épaissir les sommets. Height reste une donnée disponible, sans déplacement automatique.

Six atlas séparés par projection : top-down, isométrique 2:1, profil ; à **64 et 32 px/m**, avec 2 px d’extrusion et UV explicites. **120 frames par atlas** : 56 variantes de surface et 64 raccords de transition. Top/profil maîtres 272×2 040 px, iso maître 528×2 040 px ; top/profil optimisés 144×1 080 px, iso optimisé 272×1 080 px. Les profils sont des swatches de matière, pas des tuiles de plateforme complètes.

Transitions : sable/roche, sec/humide, terre/boue, sable/eau indépendante. Ce dernier ensemble est un masque alpha de sol, sans système d’eau intégré. Ses pixels conservent la couleur du sable sous l’alpha partiel, conformément au PNG straight-alpha : pas de multiplication prématurée ni de bord noir. L’utilisateur place l’eau séparément.

Collections modulaires `warlike-coastal-surfaces.js` et `warlike-coastal-surfaces-2d.js`, index et manifestes générés automatiquement. Aperçus WebP empaquetés, chargement asynchrone existant ; export limité aux atlas ou modèles et maps effectivement utilisés. Générateur commun réutilisé avec une option de dimensions planes exactes ; ses anciennes recettes gardent leur sortie historique. Aucun changement de renderer, de workflow CI, de Cloudflare/R2 ou de gameplay. Bundle généré exclu.

## Preuves

- **15/15 tests ciblés** et deux configurations TypeScript réussies. Les 112 PNG PBR et six atlas passent hashes, dimensions, UV, extrusion, normales et raccords de pixels. Test spécifique des 96 masques de rive : RGB du sable préservé sur tous les pixels concernés, transparence réelle et aucun matériau d’eau caché parmi les surfaces.
- **7 contrôles navigateur réussis** : aperçu et vrai glisser-déposer Project Assets, peinture souris, TileMap top et iso, Scene/Play/Stop, sauvegarde/réouverture et véritables ZIP exportés. Empreinte de pixels 2D identique dans les parcours comparés. Trois matériaux représentatifs chargent Base/Normal/ORM en Scene, Play et export, sans erreur WebGL, de matériau ou de requête terrain.
- Gaia Water est réellement testé séparément : un heightfield Gaia de support et un lac indépendant sont ajoutés autour des plans PBR ; **176 triangles d’eau** sont observés dans Scene, Play et le lecteur ZIP. Les textures ne modifient ni l’eau, ni le heightfield. Le lac et les plans sont des entités distinctes.
- Mesure sur Chromium/SwiftShader, profil `legacy`, ombres coupées, 1 200×800 : environ **9,4 mises à jour de viewport/s en Scene, 20,6 en Play et 7,1 dans le lecteur exporté**, sur fenêtres courtes de 60 RAF ; estimation du tas JavaScript **47,4 Mo** dans l’éditeur et **20,5 Mo** dans le lecteur. Le rapport conserve les durées, compteurs et valeurs exactes. Ce sont des observations du banc logiciel, sans équivalence avec les performances du matériel cible, sans mesure de mémoire GPU ni garantie de charge massive.

La planche originale se trouve dans `assets/free/warlike/coastal-surfaces/contact-sheet.webp`. Six captures du vrai moteur sont jointes dans ce dossier.

## Limites

Certification partielle. Gaia 3D garde ses couleurs de sommets : aucune application de ces PNG en splat/PBR sur son heightfield n’est annoncée. Le test Gaia Water établit la coexistence avec des plans texturés indépendants, pas une intégration automatique des masques de rive au shoreline 3D. L’eau animée n’est pas soumise à une comparaison de pixels figée entre instants. AO synthétique local, pas un scan mesuré. Les projets historiques complets, tous navigateurs et matériels, grandes scènes et colliders de relief restent à certifier. Dépendances d’intégration : TERR.05, TERR.06, TERR.07 ; les améliorations GLB plates restent dans #721. Aucune nouvelle PR ouverte pour ce lot.
