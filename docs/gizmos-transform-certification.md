# CERT.04 — Gizmos et Transform

## Défaut corrigé

Avec deux objets de yaw 0° et 90°, sélectionner le second en dernier le rend actif. En mode Local, son axe X correspond alors à l'axe Z du monde. Le gizmo utilisait son pivot, mais les axes du **premier objet dans le tableau des entités**. Le déplacement suivait donc le mauvais repère.

`activeGizmoObject3d` choisit le dernier identifiant sélectionné encore présent parmi les candidats. Pivot, dessin et début du glisser utilisent ce même choix. Les routes et les surfaces d'eau conservent leurs outils propres et restent exclues des candidats Transform. Aucun format de projet ni aucune préférence enregistrée ne change.

Un second défaut apparaît après l'édition du pas de snapping : le drag appelle `preventDefault`, ce qui conservait le focus du champ précédent. Ctrl+Z/Ctrl+Y pouvaient alors viser ce champ plutôt que l'historique de scène. Le début d'un drag libère désormais ce focus ; le scénario conserve le réglage de snapping juste avant le drag pour reproduire et vérifier ce cas.

## Contrôles en navigateur

`scripts/test-gizmos-transform-browser.mjs` construit une scène de primitives avec un parent, un enfant, un petit-enfant et un objet indépendant. Chaque objet conserve aussi un composant personnalisé inconnu. Le test réalise de vrais mouvements de souris sur les poignées SVG de l'éditeur ; seul l'événement `pointercancel` est envoyé explicitement avec l'identifiant du pointeur observé.

| Contrôle | Attendu |
|---|---|
| Sélection multiple, Local | Le dernier objet sélectionné oriente le déplacement ; l'ordre de stockage ne décide pas du repère |
| Move X/Y/Z, deux côtés de la scène | Le déplacement vers l'extérieur de la poignée suit l'axe positif ; les autres coordonnées restent stables |
| Rotate X/Y/Z, deux côtés | Un balayage de 25° produit la rotation attendue, avec le signe lié au côté de la caméra |
| Scale X/Y/Z, deux côtés | Seule la dimension choisie augmente ; centre horizontal et hauteur de base sont conservés |
| Hiérarchie sur trois niveaux | Matrices et positions correspondent à un oracle de multiplication écrit dans le test, indépendant des helpers moteur |
| Historique | Un drag = une entrée ; Undo et Redo restaurent la scène |
| Snap 0,5 m | Déplacement quantifié ; parent et descendants sélectionnés bougent une seule fois |
| Annulation Move/Rotate/Scale | Restauration de la hiérarchie ; aucune entrée d'historique supplémentaire |
| Outil Transform combiné | La boîte d'échelle est manipulée à la souris |
| Play/Stop, sauvegarde et actualisation | Transform, IDs, matrices de hiérarchie et composants inconnus sont conservés |
| Export Web | ZIP téléchargé depuis l'éditeur, extrait puis lancé avec les requêtes externes bloquées ; les mêmes données Transform et matrices se retrouvent dans le lecteur |

La matrice globale comporte 18 drags (trois modes × trois axes × deux azimuts opposés : yaw 0,65 et 0,65 + π, pitch 0,45 radian). Le scénario vérifie aussi les autres cas du tableau. Pour le protocole de scène utilisé, les dimensions géométriques portent l'échelle ; une modification de taille du parent adapte donc la base locale de ses enfants directs. L'oracle tient compte de cette convention existante au lieu de confondre dimensions et matrice de pose.

Les données JSON gardent les mêmes clés et valeurs non numériques. Les comparaisons de restauration admettent l'arrondi des matrices (`1e-7 × max(1, abs(valeur))`) ; l'oracle hiérarchique utilise `1e-6`, et les mouvements de souris une tolérance angulaire de 1,5°. Aucune identité binaire des nombres flottants n'est annoncée.

Le scénario existant `scripts/test-authoring-integrity-browser.mjs` complète la vérification avec quatre cas : anciens et nouveaux projets, en 2D et en 3D. Il couvre sauvegarde, réouverture, previews, Play/Stop, conservation des composants et données destinées à l'export ; ce n'est pas une matrice complète de poignées 2D.

## Reproduction

Exécution locale du 7 décembre 2026, base `2b7f885da9241ea6f6b95419e47dcc1857e52f2b` avec les changements de ce lot :

| Vérification | Résultat |
|---|---|
| Régressions ciblées Transform, hiérarchie, active selection, snapping, compatibilité et règles CI | 40 tests réussis, aucun échec |
| Vérification TypeScript | Réussie |
| Construction du lecteur | Réussie ; fermeture de 234 modules sans import Editor |
| Parcours Gizmos Chromium | PASS, 23 contrôles consignés, aucune erreur de page collectée |
| Anciens et nouveaux projets 2D et 3D | Quatre cas de compatibilité réussis ; sauvegarde, réouverture et Play/Stop |

Le défaut du repère Local et celui du focus de snapping ont chacun été reproduits dans le scénario avant correction. Ces résultats locaux ne sont pas un statut CI et ne lèvent pas les limites du lot.

```sh
npm install --no-package-lock
npx playwright install chromium
npm run build:runtime
npm run typecheck
node --test tests/gizmo-active-selection.test.mjs tests/scene-graph-transforms.test.mjs tests/local-transform-editor.test.mjs tests/transform-selection-roots.test.mjs tests/scene-editor-visual-scale.test.mjs tests/gaia-road-gizmo.test.mjs tests/rust-gizmo-fallback.test.mjs tests/legacy-editor-layout-migration.test.mjs tests/ci-generated-files.test.mjs
node scripts/test-gizmos-transform-browser.mjs
node scripts/test-authoring-integrity-browser.mjs
```

Le premier scénario accepte `WARLIKE_CHROMIUM`, le second `WARLIKE_CHROMIUM_EXECUTABLE`, pour un Chromium installé séparément. Le workflow `gizmos-transform-browser.yml` publie les rapports et captures de `.validation-tools/gizmos-transform/` et `.validation-tools/authoring-integrity/`, y compris en cas d'échec.

## Limites avant clôture du lot

- Les drags 3D couvrent le repère Global et la régression Local en sélection multiple. Les rotations locales composées et chaque configuration du pivot personnalisé ou Center demandent leur propre matrice.
- Le test navigateur utilise des primitives. Les GLB, colliders ajustés, terrains et points d'édition spécialisés conservent leurs validations distinctes.
- Seul le snapping grille est manipulé dans ce scénario. Accrochage aux sommets, arêtes et surfaces à compléter.
- La validation 2D est un parcours de compatibilité et de conservation des données ; les poignées 2D doivent encore compléter leur certification.
- Le lecteur exporté conserve les données contrôlées. L'égalité exacte des pixels entre Scène et Game, dont les caméras diffèrent, n'est pas un critère de ce lot.
- Les fixtures historiques représentent des formats pris en charge ; elles ne certifient pas toutes les sauvegardes utilisateur.

Le lot 04 reste en cours et aucune priorité structurelle globale n'est cochée automatiquement.

## Complément du 18 décembre 2026 — poignées 2D, Collider et Inspector

`scripts/test-gizmo-drag-browser.mjs` (`gizmo-drag-browser.yml`) ajoute ce que ce lot laissait ouvert : la matrice des poignées 2D (déplacer X, Y, libre ; tourner ; échelle) avec une caméra zoomée, et, en 2D comme en 3D, la concordance entre Transform, géométrie dessinée, Collider et Inspector après chaque glisser. Il a révélé un zéro négatif laissé par la rotation autour de X, corrigé dans `quaternionEuler3d`. Détail et suite dans `docs/manipulation-audit.md`.
