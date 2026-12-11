# AN.06d — Benchmark des poses et de la déformation GLB

Mesures des vraies fonctions natives sampleRigPose et deformGlbParts sur le GLB animé UAL1 déjà utilisé dans les tests humanoïdes. Trois profils : marche seule, mélange de deux marches, mélange et couche supérieure masquée. Buffers distincts par instance, vérification de déformation réelle, de valeurs finies et de checksum reproductible. Échantillonnage et déformation chronométrés séparément ; durée par lot p50/p95/max/moyenne. 1, 10, 50, 100 entités par défaut, plafond de 250 et budget conservateur de 256 MiB de buffers de sortie.

```sh
node --expose-gc scripts/bench-animator-pose.mjs
node scripts/bench-animator-pose.mjs --browser --counts=1,10,50 --frames=60
node --test tests/animator-pose-benchmark.test.mjs
```

Le mode Chromium exécute les mêmes fonctions dans un vrai navigateur headless via un serveur local ; il ne rend pas la scène et ne mesure pas les FPS. Le mode Node fournit aussi le CPU et les instantanés mémoire du processus ; ces mesures comprennent la préparation des instances et les vérifications, à la différence des temps par frame. Ne pas comparer des mesures de CPU Node à des FPS Chromium. Aucun rendu GPU, IK, root motion, physique, gameplay ou export Web complet n'est inclus. Ce lot est du tooling, aucun fichier du moteur ni workflow modifié.

Les tests et mesures n'ont pas été exécutés à la livraison : aucun résultat de performance n'est revendiqué. La certification de la scène réelle et de l'export reste distincte.
