# Animations de combat des soldats du Tactical Pack

Les six soldats armés gagnent `Aim`, `Shoot`, `Reload`, `Hit` et `Death` ; l'équipage, sans arme, gagne `Attack`, `Hit` et `Death`. Les dix clips d'origine ne changent pas.

L'arme est maintenant tenue par un os `Weapon`, enfant de `Hand_R` : elle ne se plie plus quand les bras bougent. Poches, étuis et sacs suivent le buste ou le bassin.

Un soldat déposé depuis la bibliothèque a un Animator prêt : il marche et court selon sa vitesse réelle.

| Paramètre | Effet |
|---|---|
| `aim`, `crouch` (oui/non) | tenir la visée, s'accroupir |
| `shoot`, `reload`, `hit`, `attack` (déclencheurs) | jouer une fois |
| vie à 0 | `Death`, tout seul |

Un soldat déjà placé dans un projet garde son ancien Animator : ses nouveaux clips sont disponibles, mais les états sont à ajouter, ou le soldat à remplacer.

Recharger ne détache pas le chargeur, qui fait partie du modèle. Sur le tireur de précision et l'équipage, quelques faces qui soudaient un gant au fusil ou à la cuisse ont été retirées.

Reconstruire : restaurer les GLB d'avant depuis Git, puis `python3 scripts/assets/build-tactical-combat-clips.py`.
