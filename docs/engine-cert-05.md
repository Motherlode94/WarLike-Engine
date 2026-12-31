# CERT.05 — Chargement GLB dans Chromium

22 décembre 2026 · [ddafa9a](https://github.com/Motherlode94/WarLike-Engine/commit/ddafa9a7fbd0bd9b3c6ee3498a877051d4e72094) · [Données et modèles](engine-cert-05-results.json)

**Résultat.** Dans chaque contexte neuf, le chargeur a décodé chaque modèle une seule fois. La lecture ultérieure des 10 000 références a renvoyé les mêmes objets de géométrie, sans nouveau décodage. Aucun changement du moteur.

| Modèles distincts | Triangles uniques | Premier chargement (ms) | 10 000 accès en cache (ms) |
| ---: | ---: | ---: | ---: |
| 10 | 2270 | 892.5 | 6.5 |
| 25 | 6030 | 1021.9 | 2.7 |
| 50 | 17114 | 1156.7 | 2.8 |
| 56 | 70096 | 1697.7 | 8.8 |

## Reproduction

Depuis la racine du dépôt avec les dépendances installées, exécuter `node scripts/cert05-glb.mjs`. Playwright utilise Chromium installé ou le chemin fourni par CHROMIUM_PATH. L’essai local utilise Chromium 158.0.8127.0. Les 102 tests de [CERT.03](engine-cert-03.md) ont aussi réussi.

- Chaque palier utilise un contexte navigateur neuf. Les fichiers proviennent du dépôt et sont servis en mémoire via Playwright. La première mesure débute après l’import du catalogue principal. Elle inclut la planification, les requêtes locales, le démarrage des workers et le décodage. Un seul passage chronométré par palier.
- Les 56 fichiers totalisent 5 461 512 octets. Le dernier palier ajoute six véhicules WarLike aux 25 modèles Kenney et 25 modèles WarLike plus légers.
- Le test construit 10 000 références légères et appelle prefetchSceneModels puis getModelGeometry. Il vérifie les valeurs finies des sommets, les totaux de triangles du catalogue, les réponses de trois workers et le partage par identité des géométries à chaud.
- Après les mesures, le test soumet un GLB invalide puis remplace son fichier local par un GLB valide sous le même identifiant. Le rejet puis la reprise aboutissent aux quatre paliers. Une requête de contrôle supplémentaire fournit ce fichier.

## Limites

Ces temps dépendent de la machine et de l’interception Playwright. Ils ne mesurent ni un CDN, ni le démarrage complet de l’éditeur. Les références ne sont pas 10 000 GameObjects rendus. Le décodage des images de texture, les transferts GPU, la VRAM et la libération de mémoire après plusieurs cycles de scène restent à vérifier.
