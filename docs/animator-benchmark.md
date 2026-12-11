# AN.06c — Benchmark Animator multi-entités

Mesure directe de stepAnimator, sans changer le moteur. Quatre profils : Blend Tree 1D (3 points), 2D (16 points), graphe dense (32 états et 96 transitions), et graphe dense avec quatre machines de couche indépendantes. Les entités partagent le contrôleur auteur et conservent leurs propres paramètres et horloges. Transitions, événements et mélanges sont évalués. Le rapport indique les frames traitées, couches, samples, événements et checksum.

## Exécution

```sh
node --expose-gc scripts/bench-animator.mjs > animator-benchmark.json
node --expose-gc scripts/bench-animator.mjs --counts=1,100,500,1000 --frames=60 --warmup=20 --scenarios=blend2d,graph32
node --test tests/animator-benchmark.test.mjs
```

Le profil par défaut utilise 1, 50, 100, 250 et 500 entités, 30 frames de chauffe et 120 mesurées. Pour 1 000 entités, demander explicitement --counts=1000. Temps simulé fixe de 1/60 s. Les mesures de temps de lot incluent mise à jour des paramètres et instrumentation ; CPU user/system du processus entier, heap/RSS/external avant/après, avec GC explicite facultatif. Les valeurs de mémoire sont des instantanés, pas un pic ni une mesure de fuite. Le delta retained inclut le graphe, les propriétaires et le rapport, et non uniquement les structures Animator.

## Interprétation et comparaison

Le résultat n'est pas un FPS : ni rendu GLB, skinning, IK, GPU, scripts de jeu, physique ou export navigateur ne sont inclus. Ne pas extrapoler un nombre d'entités jouables. Comparer les mêmes profils, arguments et matériel sur deux worktrees, en copiant ce script identique dans chacun, avec le même Node et plusieurs répétitions. Comparer les checksums et compteurs avant les temps ; écarter les mesures non comparables. Les tests de smoke ne fixent pas de seuil de vitesse dépendant de la machine. Un profil de navigateur et un benchmark de pose GLB restent un lot distinct.

Statut : script et tests ajoutés. Le dépôt n'est pas accessible depuis le terminal local (DNS), donc aucun résultat de mesure ni certification navigateur n'est revendiqué à la livraison. Exécuter le smoke test en CI et le benchmark complet sur une machine de référence.
