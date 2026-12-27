# Armes tactiques

29 armes fictives, 16 armes de service (une par soldat des nations et factions) et 6 accessoires dans le style des soldats réalistes : bibliothèque → Armes → « Armes tactiques ». Licence CC0, aucun modèle ni marque externe. 116 à 4 168 triangles, moins de 0,4 Mo chacune.

## Mettre une arme dans la main d'un soldat

1. Dépose le soldat « · Animated », puis l'arme.
2. Sélectionne l'arme. Dans **Bone Socket**, choisis le soldat dans « GameObject animé ». Le point `Socket_Weapon` est déjà choisi, la poignée est déjà calée.
3. Ajuste au besoin avec Offset et Rotation offset.

Sur l'Animator du soldat, active `armed`, puis `aim`.

## Armes de service

Une par soldat : Japon, États-Unis (deux), France, Allemagne, Israël, Chine, Russie, Ukraine, Irak, Iran, RD Congo, commando, mercenaire, insurgé, équipage. Silhouette et finition changent d'une nation à l'autre ; elles restent inventées et ne copient aucun modèle réel.

## Contenu

- **Parties mobiles** : `Magazine`, `Bolt`, `Trigger`, `Pin` sont des nœuds séparés.
- **Animations de l'arme** : déclencheurs `fire` et `reload` de son Animator. Les grenades ont le clip `PullPin`.
- **Repères** : `Socket_Muzzle` (flammes, projectiles), `Socket_LeftHand`, `Socket_Sight` et `Socket_Magazine` (accessoires).

Le moteur ne contient aucune règle de tir : dégâts, cadence et munitions s'écrivent dans les scripts du jeu.

Limites : la main gauche suit l'animation du soldat, elle ne s'ajuste pas à la longueur de chaque arme. La mitrailleuse lourde est sur trépied et n'a pas de Bone Socket.

Reconstruire : `python3 scripts/assets/build-tactical-weapons.py`, puis `python3 scripts/assets/build-thumbnail-atlases.py --pack warlike/tactical-weapons`, puis `npm run build:runtime`.
