# Extension Simulation (2D et 3D)

Un atelier qui tourne tout seul et qui se gère : machines, chaîne de production, stocks, vente,
usure et améliorations. Pas de personnage à diriger : on agit depuis un panneau.
(Le composant existant `Simulation · Réseau et monde` — énergie, destruction, réparation — n'est
pas modifié ; les deux peuvent cohabiter.)

| Composant | Sur | Rôle |
| --- | --- | --- |
| `Simulation · Entrepôt` | un objet de la scène | Stock de départ (`argent:60 ; minerai:10`), place par marchandise (l'argent n'est pas limité), objectif à atteindre. Un seul par scène. |
| `Simulation · Machine` | une machine | Transforme une entrée en sortie à chaque cycle ; sans entrée, c'est une source (une mine). S'use à chaque cycle, tombe en panne à 100 %. Chaque niveau raccourcit le cycle de 20 %. |
| `Simulation · Vente` | un comptoir | Vend une marchandise à intervalles réguliers ; l'argent rejoint le stock. |

États d'une machine, lisibles sur la machine (couleur) et dans le panneau : en marche, attend son
entrée (ambre), entrepôt plein (bleu ; la production finie attend dans la machine), en panne
(rouge), à l'arrêt (gris).

**Panneau du jeu** (à droite, pendant le jeu) : pour chaque machine, sa recette, son niveau, son
usure, la barre du cycle, et trois boutons — Arrêter / Mettre en marche, Réparer (coût), Améliorer
(coût × niveau). **Bande d'état** : argent, objectif, stocks, machines en panne.

Variables Blueprint : `sim_money`, `sim_<marchandise>`, `sim_running`, `sim_broken`, `sim_goal`.
Signaux nommables : cycle terminé (par machine), objectif atteint.

## Kit de départ

`GameObject ▸ Simulation ▸ Kit de départ`, en 2D comme en 3D : mine → fonderie (2 minerais = 1
lingot) → atelier d'outils (2 lingots = 1 outil) → comptoir (40 par outil), entrepôt avec 60
d'argent, objectif 400. Laissée seule, la mine tombe en panne au bout de 25 cycles et la chaîne
s'assèche : il faut réparer, et améliorer pour aller plus vite. Objets seuls : machine, entrepôt,
comptoir.

## Vérifié

- `tests/simulation-factory.test.mjs` : stock, cycle exact malgré les arrondis, attente d'entrée,
  entrepôt plein, usure et panne, arrêt, réparation et amélioration au prix annoncé, vente,
  chaîne complète du kit avec panne puis objectif, kit gagnable en 2D et en 3D, câblage.
- `npm run test:genres:browser -- simulation` (Chrome, rendu logiciel), en 2D puis en 3D : la chaîne
  produit et vend seule, Arrêter / Mettre en marche avec les vrais boutons, amélioration payée 40,
  panne affichée puis réparée au bouton, objectif atteint par une vente, Stop qui rend la scène
  (couleurs comprises).
- `-- simulation-full` : une partie entière sans rien provoquer, aux seuls boutons du panneau —
  la mine tombe en panne d'elle-même, elle est réparée, améliorée une fois, et l'objectif de 400
  est atteint par les ventes (109 s lors du dernier passage).
- `-- export` : le kit exporté en jeu Web, en 2D et en 3D, rejoué seul — première vente, machine
  arrêtée depuis le panneau, aucune requête extérieure.

## Non vérifié, limites

- Scène de gestion sans personnage : en 2D, le cadre d'état du personnage (santé, kills, arme)
  n'est plus dessiné, comme pour un RTS, et l'aide en bas de la vue parle du panneau. Dès qu'un
  personnage jouable est dans la scène, le cadre revient.
- Une entrée et une sortie par machine ; pas d'énergie, de salaires ni de transport entre machines
  (les tapis roulants du kit sont un décor) ; le stock n'est pas dans les sauvegardes de progression.
- Edge, Firefox, Safari réels et une vraie carte graphique : non testés.
