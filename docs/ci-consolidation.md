# CI commune — trois contrôles par pull request

`quality.yml` est le seul workflow automatique sur les pull requests. Il expose :

| Contrôle | Couverture |
|---|---|
| Code and export | Syntaxe JS, TypeScript, tous les `tests/*.test.mjs`, manifestes, fermeture des dépendances et export portable |
| Browser acceptance | Toutes les commandes navigateur distinctes des anciens workflows, avec leurs variables d'environnement |
| Native and isolation | C#, pont réel, Python/C++, isolation Bubblewrap et exports en navigateur ; audits Python et géométrie Rust selon les fichiers modifiés |

Le déclenchement `push` est limité à `main`. Les anciennes exécutions d'une même PR sont annulées lorsqu'une nouvelle arrive. Les workflows de diagnostic historiques restent disponibles manuellement ; leurs tests ne sont pas supprimés. Les publications du bundle, du WASM et de la bibliothèque de modèles sur `main`, ainsi que la certification répétée P6, gardent leurs déclenchements propres.

## Préparation partagée

Le contrôle Code installe les dépendances avec `npm ci` et le cache npm du lockfile. Il reconstruit le runtime une fois, contrôle les manifestes, restaure le cache Chromium et télécharge les navigateurs manquants une seule fois. Un artefact propre à l'exécution transmet dépendances, bundle, manifestes et Chromium aux deux contrôles d'intégration. Aucune réutilisation de runtime d'un autre commit. Les bibliothèques système restent installées sur chaque machine ; les trois contrôles utilisent Ubuntu 22.04 pour conserver les espaces de noms nécessaires à l'isolation native.

## Sélection prudente

`scripts/ci-plan.mjs` compare les commits de la PR (ou le précédent commit de `main`). Seuls les changements limités à la documentation non exécutable évitent les contrôles d'intégration. Le code partagé, les assets, les scripts, la CI, les chemins inconnus ou une comparaison impossible déclenchent la couverture complète. Une modification de la CI sélectionne aussi les outils Python et Rust. Cette sélection évite d'affirmer qu'un changement du renderer ne concerne qu'un seul test.

`.github/ci-suites.json` conserve les commandes distinctes et leur provenance. `scripts/ci-suites.mjs` les exécute successivement, poursuit après un échec, tue les descendants d'une suite bloquée et retourne un échec global dès qu'une suite échoue. Chaque suite dispose par défaut de dix minutes ; le groupe WarScript dispose d'une heure. Le contrôle navigateur est plafonné à quatre heures. Les captures, rapports et résultats déjà produits restent disponibles même en cas d'échec.

## Validation et intégration

Exécuter `node --test tests/ci-consolidation.test.mjs tests/ci-generated-files.test.mjs tests/structural-priorities.test.mjs`, puis un validateur de workflows GitHub Actions. Le test d'inventaire empêche d'oublier une commande des anciens diagnostics et vérifie que tous leurs fichiers de tests unitaires sont couverts par `npm test`.

Si la protection de branche impose les anciens noms de contrôles, remplacer ces exigences par les trois noms ci-dessus lors de l'intégration. Une réouverture de PR relance des contrôles ; elle ne corrige ni la configuration ni les anciennes files d'attente.
