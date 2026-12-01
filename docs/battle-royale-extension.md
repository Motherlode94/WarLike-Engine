# Extension Battle Royale (3D)

Une zone qui se referme, des combattants tous ennemis les uns des autres, le dernier debout
gagne. L'extension s'appuie sur l'extension FPS pour le joueur, les armes et le butin.

| Composant | Sur | Rôle |
| --- | --- | --- |
| `Battle Royale · Zone` | un repère | Sa place est le centre de la zone. Elle attend, rétrécit, recommence, jusqu'au rayon final. Hors zone on perd de la santé deux fois par seconde, davantage à chaque phase. Les combattants de l'ordinateur y reviennent à pied. Déclare la victoire du dernier debout. |
| `Battle Royale · Combattant` | un personnage | Il participe au match. Le joueur participe d'office. |

Les objets marqués du tag `royale-post` sont répartis sur le bord de la zone et la suivent : ce
sont eux qui la montrent. Un combattant doit avoir une équipe (`team`) à lui pour se battre contre
tous ; deux combattants de la même équipe sont alliés.

Variables Blueprint : `royale_alive`, `royale_total`, `royale_radius`, `royale_phase`,
`royale_countdown`, `royale_outside`, `royale_rank`. Signaux nommables : début d'un
rétrécissement, fin du match.

Fin du match : le joueur dernier debout gagne (rang 1). S'il tombe, c'est la défaite habituelle du
moteur, et son rang est publié.

## Kit de départ

`GameObject ▸ Battle Royale ▸ Kit de départ` (projet 3D) : terrain de 110 m, 18 abris, zone de 45 m
qui se referme en trois fois jusqu'à 5 m, 28 balises, joueur FPS armé, sept adversaires (quatre au
corps à corps, trois tireurs) chacun seul contre tous, six butins, ciel et brume légère. Objets
seuls : zone, combattant, balise.

Bande d'état en jeu : en vie, rayon et phase, compte à rebours, alerte hors zone, classement.

## Vérifié

- `tests/battle-royale.test.mjs` : chronologie de la zone, dégâts hors zone et par phase, retour
  des combattants, balises, victoire, rang, signaux, équipes ennemies, kit, câblage.
- `npm run test:genres:browser -- royale` (Chrome, rendu logiciel) : kit créé par la commande du
  menu, match lancé à 8, zone qui se referme, balises sur le bord, combattants pris dehors qui
  reviennent en perdant de la santé, joueur hors zone blessé et averti, dernier debout, Stop.
- `-- royale-armed` : un match à trois joué pour de bon. Éloignés de 62 m, les deux adversaires
  restent intacts ; rapprochés à 7 m, ils se blessent entre eux sans un seul tir du joueur. Puis
  le joueur gagne arme en main : caméra pointée sur le plus proche, touche F tenue, jusqu'au
  dernier debout (rang 1, munitions consommées).
- `-- export` : le kit exporté en jeu Web et rejoué seul — 8 combattants, bande d'état, zone qui
  se referme, aucune requête extérieure.

## Non vérifié, limites

- Dans le match armé, la santé du joueur est relevée (5000) et la caméra est pointée par le test :
  à quelques images par seconde sur le rendu logiciel, ce ne sont pas les réflexes qui sont
  vérifiés. Le match complet à huit avec zone n'est pas joué arme en main de bout en bout.
- Les combats entre adversaires reposent sur l'IA existante (équipes différentes = ennemis) ; ce
  qui est mesuré : ils se blessent quand ils se voient, pas la qualité de leur tactique.
- La zone est montrée par des balises, pas par un mur translucide ; pas de minicarte du cercle.
- Un combattant plus lent que la zone meurt dehors : régler la durée des rétrécissements.
- Pas de saut en parachute, pas d'inventaire au sol au-delà des ramassages FPS.
- Edge, Firefox, Safari réels et une vraie carte graphique : non testés.
