# Extension Action-Plateforme (2D)

Ce qu'il faut à un jeu de plateforme au-delà de courir et sauter. Quatre composants (catégorie
**Plateforme**, projets 2D), un kit de départ jouable, une bande d'état en jeu.

| Composant | Sur | Rôle |
| --- | --- | --- |
| `Plateforme · Ennemi` | un ennemi | Va et vient à pied ou en vol. Demi-tour aux murs, au bord de sa plateforme, au bout de sa patrouille. Blesse au contact. Meurt quand le héros lui saute sur la tête (le héros rebondit) ou le frappe. Coups à encaisser, points, signal à sa mort. |
| `Plateforme · Piège` | pics, lave, vide | Dégâts au contact, ou une vie perdue d'un coup. |
| `Plateforme · Attaque du héros` | le héros | Un coup devant lui (touche F par défaut), portée et délai réglables. |
| `Plateforme · Vies du héros` | le héros | Sans santé : une vie de moins, santé pleine, retour au dernier point de reprise. Sans vie : partie perdue comme d'habitude. |

Après un coup reçu, le héros est repoussé et invulnérable un court instant.

Variables Blueprint : `platformer_lives`, `platformer_health`, `platformer_score`,
`platformer_enemies`. Signaux nommables : mort d'un ennemi, vie perdue.

## Kit de départ

`GameObject ▸ Action-Plateforme ▸ Kit de départ` (ou menu Créer). 135 objets : le parcours de la
vitrine 2D, avec en plus six ennemis (slimes, escargot blindé à deux coups, mouches), deux cactus,
deux points de reprise, trois vies et l'attaque. Une chute coûte une vie. Objets seuls : ennemi qui
marche, ennemi qui vole, piège.

Les ennemis du kit ne sont pas pris par la logique d'ennemis 2D intégrée (`behavior: none`) : ils
ne volent pas vers le joueur, ils suivent leur plateforme.

## Vérifié

- `tests/platformer-action.test.mjs` : patrouille (mur, bord, distance, vol), saut sur la tête,
  contact et invulnérabilité, attaque devant et délai, pièges, vies et point de reprise, kit, câblage.
- `npm run test:genres:browser -- platformer` (Chrome, rendu logiciel) : kit créé par la commande du
  menu, bande d'état, ennemis qui bougent seuls, saut sur la tête par la vraie gravité, coup avec la
  vraie touche F, contact, chute réelle dans un trou, Stop qui rend la scène.
- Trouvé par ce test et corrigé : les vies étaient rangées sur le héros, et le retour au point de
  reprise les lui rendait. Elles appartiennent maintenant à la partie.

## Non vérifié, limites

- Edge, Firefox, Safari réels et une vraie carte graphique : non testés. (Le kit exporté en jeu Web
  a été rejoué : bande d'état, saut sur la tête qui marque 100.)
- En plein jeu 2D, un clic dans la vue fait marcher le héros vers ce point (comportement existant
  du moteur) : à savoir quand on teste à la souris.
- Certains toits du parcours sont des marches basses : un slime passe dessous, pas le héros.
- Pas d'animation d'attaque ni de son propres à l'extension ; les ennemis ne tombent pas (ils
  restent sur leur plateforme) ; les vies ne sont pas dans les sauvegardes de progression.
