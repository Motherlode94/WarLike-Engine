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

## Non vérifié, limites

- Dans le test, le joueur ne joue pas : il est placé au centre et rendu increvable pour que le
  match aille au bout, et la victoire est obtenue en retirant la santé des autres. Un match gagné
  à la main, arme en main, n'a pas été rejoué par le test.
- Les combats entre adversaires reposent sur l'IA existante (équipes différentes = ennemis) : leur
  déroulement n'est pas mesuré.
- La zone est montrée par des balises, pas par un mur translucide ; pas de minicarte du cercle.
- Un combattant plus lent que la zone meurt dehors : régler la durée des rétrécissements.
- Pas de saut en parachute, pas d'inventaire au sol au-delà des ramassages FPS.
- Edge, Firefox, Safari réels ; jeu exporté avec ce kit non rejoué.
