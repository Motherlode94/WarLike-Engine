# Armes à feu 2D / 3D

Le profil `firearm` du composant Combat tire par rayon : la première couverture ou le premier corps intercepte le tir. Portée, dégâts, récupération, taille du chargeur, munitions initiales, réserve, durée de rechargement et tir automatique sont configurables. F ou clic gauche tire, R recharge ; des actions Input personnalisées `attack` et `reload` remplacent les touches configurées.

Le chargeur ne se remplit qu’à la fin du rechargement, dans la limite de la réserve. Aucun tir pendant le rechargement ou sans munition. Mort et entrée en véhicule interrompent la recharge. Les ressources sont des données sérialisables `combatState`, conservées par les sauvegardes et les changements de scène avec le groupe. Stop restitue les réglages d’origine.

Le tir est instantané (hitscan), sans balistique, chute de balle ou pénétration. En 3D, il suit le point visé par la caméra ; en 2D, la souris ou l’orientation du personnage. Les volumes 2D utilisent les limites des colliders et les cellules solides de Tilemap. Les corps 3D utilisent les requêtes de collision du moteur actif.

Validation : cadence, chargeur vide, rechargement partiel, réserve, couverture fine, alliés, portée et interruption après la mort ; Play/Stop, sauvegarde/réouverture et export Web isolé en 2D/3D.
