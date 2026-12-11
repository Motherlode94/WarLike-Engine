# TERR.05 — Régression des aperçus empaquetés (#711)

Les URL virtuelles des miniatures WebP étaient assignées directement à `img.src` dans l’Inspector, la grille historique, l’aperçu détaillé et les favoris. Ces vues utilisent maintenant le résolveur partagé `setThumbnailSrc`, comme Project Assets. Aucun changement de ressource, de format de projet ou de workflow CI.

Validation locale du 11 décembre 2026, Chromium headless avec SwiftShader :

- `npm run build:runtime` puis `npm run typecheck` : réussite. Le bundle généré est exclu du commit.
- Tests ciblés Game View, requêtes physiques, miniatures, atlas et attentes navigateur : 29/29.
- `WARLIKE_CHROMIUM=/tmp/chromium node scripts/test-game-view-detached-browser.mjs` : le test exact du job CI en échec passe ses 11 contrôles ; aucune erreur navigateur ou HTTP.
- `WARLIKE_CHROMIUM=/tmp/chromium node scripts/test-ground-atlas-browser.mjs` : 6 contrôles réussis, dont le décodage des miniatures dans les quatre vues corrigées. Le choix d’un aperçu et l’ajout aux favoris préservent les entités de la scène. Glisser-déposer, peinture, Scene/Play, sauvegarde/réouverture et export ZIP passent ; aucune requête terrain en échec.

Les rapports JSON et sorties ciblées sont joints. Les résultats décrivent les parcours exécutés localement ; le statut des nouvelles exécutions GitHub Actions reste à vérifier après publication.
