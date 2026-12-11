# Cubes et carrés de remplacement sur les composants seuls

Correction du 10 décembre 2026, base `0735a445`, branche `fix/unwanted-object-cubes`. Les 97 tests et 28 contrôles navigateur ont été rejoués après rebase sur `main` `6a8df230` (SCRIPT.01 intégré).

## Défaut reproduit

Les GameObjects créés pour un Halo, un effet, un texte ou un outil sans modèle recevaient le cube de secours du rendu 3D. Des caméras et sources audio explicitement invisibles échappaient aussi au filtre de visibilité dans la vue Scène. Le rendu 2D produisait le même défaut sous forme de rectangle bleu.

| Comparaison avec une scène vide, sélection effacée | Avant, pixels différents | Après |
| --- | ---: | ---: |
| Halo désactivé, 3D | 11 720 | 0 |
| Caméra 3D invisible | 11 720 | 0 |
| Source audio invisible | 11 720 | 0 |
| Texte désactivé, 3D | 11 720 | 0 |
| Halo désactivé, 2D | 4 096 | 0 |
| Texte désactivé, 2D | 4 096 | 0 |
| Champ de forces désactivé, 2D | 4 096 | 0 |

## Comportement corrigé

Une même classification de présentation distingue les modèles/sprites et les composants seuls. Le renderer, l’Inspector et la sélection emploient cette classification. Les surfaces de placement et les points d’accrochage 3D ne proposent plus le cube invisible d’un effet. Les composants restent accessibles dans la Hiérarchie ; leurs effets, textes et lignes continuent à se dessiner par leur propre passe.

Les primitives et GLB explicites, les sprites explicites et les anciennes boîtes colorées sans composant visuel restent affichés. Les valeurs de composant nulles ou fausses ne suppriment pas ces anciennes boîtes. Aucun changement de format, migration, suppression ou réécriture des entités. Le cadre filaire de sélection et les gizmos restent des aides d’édition normales.

## Vérification exécutée

- 97 tests Node réussis : régression du défaut, effets, sélection/placement 3D, sprites, éclairage 2D, caméras, Play/Stop, sauvegardes de disposition et frontière Engine/Editor.
- TypeScript : `npm run typecheck` réussi.
- Lecteur reconstruit : 282 modules, sans import de l’éditeur. Les listes de modules et de fichiers sont mises à jour ; le bundle généré reste exclu du commit.
- 28 contrôles Chromium réussis par `scripts/test-object-cubes-browser.mjs` : pixels réels du canvas 2D/WebGL, composants désactivés (Halo, caméra, audio, lumière, texte, champs de forces, lignes, traînées, particules, émetteurs, lens flare, reverb, vidéo), Halo actif, lignes et textes actifs, vrai cube, véritable GLB importé depuis une fixture, clics et placement, Play/Stop, réouverture Hub 2D/3D sans modification des entités.
- Jeux de test exportés 2D et 3D réellement ouverts dans Chromium et démarrés via « Jouer » : conservation du Halo, absence de géométrie parasite, lueur et géométrie explicite visibles.

Les exports de test utilisent un manifeste de fixture limité aux ressources présentes dans ce checkout partiel, avec le véritable exporteur et le véritable bundle. Ils ne certifient pas l’export de toute la bibliothèque artistique. La reconstruction intégrale du manifeste par `npm run build:runtime` nécessite le dossier assets complet ; sa liste existante est conservée et seul le nouveau module y est ajouté. La sauvegarde personnelle IRON DEFIANCE n’a pas été ouverte : les tests utilisent des scènes représentatives, dont des objets d’ancien format conservant IDs, scripts et champs inconnus.

Preuves : [avant](validation/object-visual/before.json), [après](validation/object-visual/after.json), [capture avant](validation/object-visual/before.png), [capture après](validation/object-visual/after.png), [tests Node](validation/object-visual/node-tests.txt), [typecheck](validation/object-visual/typecheck.txt).

Reproduction : `node scripts/build-player-manifest.mjs`, `node scripts/build-player-bundle.mjs`, puis `WARLIKE_CHROMIUM=/chemin/chromium node scripts/test-object-cubes-browser.mjs`. La campagne est hors ligne, hors requêtes locales ; Chromium utilise le rendu logiciel WebGL. Les tests ne modifient pas main et ne déploient pas le site.
