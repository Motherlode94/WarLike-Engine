# CERT.02 — Coût de navigation, mémoire et géométrie statique

22 décembre 2026 · [ec48ae8](https://github.com/Motherlode94/WarLike-Engine/commit/ec48ae85841602c08d29f6b91a116ed655862eb0) · Node 24.24.0 · Xeon Platinum 8573C · Chromium 158.0.8127.0. [Résultats bruts](engine-cert-02-results.json).

**Conclusion partielle.** À 1 000 agents, le temps de navigation dépasse à lui seul le budget de 16,67 ms d'une image à 60 Hz au 95e centile. La prochaine mesure utile est un profilage de cette boucle avec des trajets de longueur comparable. Aucune conclusion sur la fréquence d'images d'un jeu complet ou sur le GPU physique.

## Navigation

Une exécution de [perf-rts-navigation](../scripts/perf-rts-navigation.mjs) par palier, sur terrain plat, par groupes de 50 au maximum. 600 pas à 1/60 s, sans rendu. Les durées représentent le temps écoulé sur la machine de test.

| Agents | Médiane par pas (ms) | P95 (ms) | Arrivés à 10 s |
| ---: | ---: | ---: | ---: |
| 20 | 0.12 | 0.67 | 4 |
| 50 | 0.26 | 1.43 | 9 |
| 100 | 0.41 | 1.45 | 19 |
| 250 | 1.46 | 4.17 | 37 |
| 500 | 3.90 | 8.15 | 36 |
| 1000 | 13.88 | 27.82 | 36 |

Au dernier palier, les 1 000 ordres sont acceptés et chaque agent se déplace. Les 20 ordres de groupe demandent au total 758 ms hors boucle de mise à jour. Le critère de réussite du script porte sur le mouvement, l'acceptation et les coordonnées finies. Il ne garantit pas l'arrivée.

Un second passage instrumenté à 1 000 agents retrouve 36 arrivées. À 3,5 m/s, la distance idéale en 10 s est de 35 m. Pour 855 agents, la distance initiale dépasse déjà cette limite majorée de la tolérance de 2 pixels. Pour reproduire le comptage, insérer ce diagnostic après les ordres et avant la boucle de simulation du script existant.

```js
const distances = units.map((unit, i) => {
  const d = agentState(unit).destination;
  return Math.hypot(starts[i].x - d.x, starts[i].y - d.y) / 64;
});
console.log(distances.filter(m => m > 35 + 2 / 64).length);
```

## Gaia et mémoire

[perf-rts-environment](../scripts/perf-rts-environment.mjs) mesure la génération CPU. Le processus est commun aux paliers. La mémoire résidente après chaque étape inclut le runtime et les allocations précédentes.

| Côté (km) | Instances générées | Tuiles plafonnées | Distribution (ms) | RSS après (Mio) |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 4404 | 0/1 | 30.8 | 55.2 |
| 2 | 6998 | 1/1 | 34.2 | 69.8 |
| 4 | 27772 | 4/4 | 114.3 | 109.3 |
| 8 | 111571 | 16/16 | 350.7 | 274.1 |

Aucun écart aux raccords mesurés. Ces chiffres ne mesurent ni la visibilité simultanée ni une fuite mémoire.

## Géométrie WebGL2

La [sonde](../scripts/cert02-static-glb.mjs) utilise le décodeur GLB, les tests de visibilité et les lots d'instances de WarLike. Elle affiche à parts égales un pin Kenney de 204 triangles et un camion de 48 triangles du dépôt dans une grille de 640 × 640 pixels. Deux appels de dessin avec un shader de test sans éclairage, textures, animation ou physique. Contrôle de pixels non vides et vérification des erreurs WebGL. Cinq passages de chauffe puis 21 mesures par palier.

| Instances | Triangles | Préparation médiane (ms) | Total synchronisé médian (ms) | P95 total (ms) | Delta tas JS (Kio) |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 12600 | 0.2 | 5.1 | 8.9 | 26.4 |
| 500 | 63000 | 0.4 | 17.3 | 20.8 | 63.8 |
| 1000 | 126000 | 0.7 | 33.8 | 52.9 | 158.8 |
| 5000 | 630000 | 2.2 | 169.0 | 198.5 | 768.1 |
| 10000 | 1260000 | 7.2 | 349.5 | 421.2 | 1523.5 |

Le total inclut la préparation, le transfert, le dessin logiciel SwiftShader et une lecture de pixel bloquante. Le delta de tas JS compare les descripteurs de la scène à une grille vide après collecte forcée, hors VRAM. Les modèles sont chargés une fois. Le coût affiché ne couvre pas celui de GameObjects complets ni du renderer de production.

## Reproduction

Depuis la racine avec les dépendances installées et Chromium disponible pour Playwright, ou CHROMIUM_PATH renseigné.

```bash
node scripts/perf-rts-environment.mjs
node scripts/perf-rts-navigation.mjs
node scripts/cert02-static-glb.mjs
WARLIKE_PERF_GPU=hardware node scripts/cert02-static-glb.mjs
```

La dernière commande a rejeté SwiftShader comme attendu. Vérifier également l'identité du GPU sur machine équipée avant toute certification. Les 85 tests ciblés de [CERT.01](engine-cert-01-07.md) ont été rejoués avec succès. Restent à mesurer le rendu de production sur GPU physique, la VRAM et la stabilité en session prolongée.
