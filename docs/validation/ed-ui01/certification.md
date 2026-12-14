# ED.UI.01 — Certification de la Hierarchy virtualisée

Base comparative : `a8d8e14d53ae29f74ae8536c973428853ad16981`. Date : 14 décembre 2026.

## Périmètre et état

Implémentation : projection itérative non destructive, virtualisation pour les scènes de plus de 200 objets, même quand les plis ou le filtre réduisent la liste, surbalayage de huit lignes, conservation des lignes qui portent le focus ou un drag actif, sélection et clavier fondés sur l’ordre logique complet. Les petites hiérarchies conservent leur chemin DOM existant. Les préférences de plis corrompues sont ignorées en mémoire ; aucune donnée de projet n’est effacée.

Certification fonctionnelle UI : **PASS**, 155 vérifications navigateur et 40 tests unitaires ciblés. Les cinq volumes (100, 500, 1 000, 5 000 et 10 000 objets) ont été testés en 2D et en 3D : sélection simple/Ctrl/Shift hors écran, clavier, vrai drag à la souris, reparentage, plis, recherche, création/duplication/suppression, Undo/Redo, sauvegarde/réouverture et restauration du document après Play/Stop. Les groupes repliés ne remontent plus les lignes cachées dans le DOM ; filtrer une grande scène à un résultat conserve aussi la virtualisation.

Au plafond de 10 000, le refus de création est testé sans altération de la scène, puis deux places sont libérées pour tester les opérations permises. Les anciennes scènes 2D et 3D sont importées, stabilisées après décodage des GLB, rendues cinq fois, exportées réellement en JSON puis réimportées. Les instantanés et les champs comparés sont dans les preuves. **La fluidité globale à 10 000 objets et les contextes Godot distincts ne sont pas certifiés** ; voir les limites ci-dessous.

## Mesures comparatives

Chaque cellule donne avant → après. « DOM » compte les éléments descendants de `#objects`, pas les seuls GameObjects. Construction = médiane de trois appels, avec layout forcé. Sélection synchrone = traitement complet du clic et de ses notifications ; peinture = délai jusqu’au deuxième rAF (approximation, pas un événement de présentation GPU).

| GameObjects | Éléments DOM | Construction + layout (ms) | Sélection synchrone (ms) | Sélection → 2 rAF (ms) | Tas JS après GC (Mio) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 1307 → 1307 | 41.60 → 52.10 | 70.90 → 59.90 | 128.50 → 100.70 | 20.32 → 20.31 |
| 500 | 6507 → 502 | 250.40 → 27.20 | 325.60 → 18.70 | 442.70 → 102.70 | 20.83 → 20.96 |
| 1000 | 13007 → 502 | 512.50 → 25.00 | 548.20 → 15.40 | 711.40 → 155.60 | 21.50 → 21.04 |
| 5000 | 65007 → 502 | 1822.30 → 31.40 | 1966.60 → 17.50 | 2989.50 → 486.10 | 27.16 → 24.65 |
| 10000 | 130007 → 502 | 3390.30 → 32.00 | 3376.40 → 24.50 | 5614.40 → 1344.20 | 34.09 → 28.46 |

| GameObjects | Défilement : FPS rAF | Défilement : p95 de frame (ms) | Défilement : frames >25 ms (%) | Play : FPS confirmés |
| ---: | ---: | ---: | ---: | ---: |
| 100 | 25.51 → 33.28 | 16.80 → 33.40 | 4.23 → 11.27 | 60.00 → 59.80 |
| 500 | 39.35 → 34.36 | 83.30 → 66.70 | 25.00 → 23.94 | 53.22 → 55.82 |
| 1000 | 35.21 → 35.21 | 50.10 → 66.60 | 39.44 → 43.66 | 35.17 → 35.48 |
| 5000 | 2.98 → 4.80 | 533.30 → 250.00 | 100.00 → 100.00 | 4.22 → 5.00 |
| 10000 | 1.13 → 1.51 | 900.00 → 833.20 | 100.00 → 100.00 | 1.26 → 1.52 |

À 10 000 objets : 38 lignes montées au lieu de 10 000, 99,61 % d’éléments DOM en moins, construction avec layout réduite de 99,06 %. Le tas JavaScript passe de 34,09 à 28,46 Mio. Ce dernier chiffre exclut la mémoire native des nœuds, le processus et le GPU ; aucune mesure totale en Mo n’est revendiquée. Les compteurs CDP de nœuds, y compris les nœuds détachés, figurent dans les données brutes.

### Limite de fluidité

Le traitement UI est fortement réduit, mais la scène de boîtes visibles reste lente à 5 000 et 10 000 objets sur ce rendu logiciel. Le deuxième rAF de sélection prend encore 1,34 s à 10 000 ; le p95 de défilement reste à 833 ms. Ce lot ne certifie donc ni un défilement global à 60 FPS à 10 000 objets, ni le moteur de simulation/rendu, ni CENDRE-01 avec ses modèles. Le bench Play répété ne montre pas de régression observée attribuable à ce lot ; trois échantillons ne sont pas un intervalle de confiance statistique.

## Méthode reproductible

- Navigateur : Chromium 158.0.8127.0, headless Linux, SwiftShader, viewport 1440 × 900, sans ralentissement CPU artificiel. Ce ne sont pas les performances de la GTX 1660 Ti de l’utilisateur.
- Même moteur de base, mêmes boîtes visibles, positions/couleurs, caméra et options de navigateur. Les requêtes externes sont bloquées. Le checkout partiel ne contient pas les miniatures décoratives du Project Browser ; ces échecs média sont communs aux deux variantes et ne représentent pas un test du Store.
- Avant : seules `js/ui/hierarchy-view.js` et `css/editor-hierarchy.css` sont servies depuis le commit de référence. Après : fichiers de la branche. Aucun backend, système de jeu ou renderer n’est modifié par ED.UI.01.
- Construction : trois exécutions, médiane ; sélection : cinq clics alternés sur deux objets visibles, médiane. Défilement : progression du scrollTop sur deux secondes pilotée par rAF, avec son travail réel de virtualisation et de rendu de scène.
- Première campagne : avant puis après. Les échantillons Play courts étaient sensibles au démarrage ; ils restent dans les données brutes. Confirmation Play : ordre inverse, deux secondes de chauffe, trois échantillons de cinq secondes par volume ; le tableau utilise leur médiane.
- Mémoire : `HeapProfiler.collectGarbage`, `Performance.getMetrics/JSHeapUsedSize` et `Memory.getDOMCounters`. Les pics d’import/duplication, la mémoire native et la mémoire GPU ne sont pas mesurés.

Commandes :

```sh
WARLIKE_CHROMIUM=/chemin/chromium node scripts/test-hierarchy-virtualization-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI_PLAY_ONLY=1 ED_UI_SKIP_ACCEPTANCE=1 ED_UI_VARIANTS=after,before ED_UI_REPORT=fps-confirmation.json node scripts/test-hierarchy-virtualization-browser.mjs
WARLIKE_CHROMIUM=/chemin/chromium ED_UI_SKIP_BENCH=1 node scripts/test-hierarchy-virtualization-browser.mjs
```

Le navigateur de ce poste était absent ; le binaire Chromium du paquet npm `@sparticuz/chromium` a été utilisé pour le test, sans ajout de dépendance au dépôt. Le drapeau `--no-zygote` est adapté à cet environnement.

## Preuves

- [Mesures et premier parcours navigateur](browser-report.json).
- [Confirmation Play](fps-confirmation.json).
- [Matrice fonctionnelle étendue](acceptance-report.json).
- [Tests unitaires ciblés](unit-tests.log) : 40/40.
- [Typecheck](typecheck.log) : réussi.

## Compatibilité et backend

Aucun format durable de projet ni identifiant d’asset ne change. Les 10 000 niveaux imbriqués et les cycles legacy sont projetés sans récursion et sans réparation destructive du document. La Hierarchy est un outil WarLike conservé par WL-GODOT-001. Les tests Scene/Game concernent le backend historique : Play clone les entités, les deux vues inspectent ces instances runtime, puis Stop restaure les données d’édition. Ils ne certifient pas un runtime Godot embarqué ni les deux contextes Godot cibles.
