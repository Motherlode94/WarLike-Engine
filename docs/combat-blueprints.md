# Méthode Blueprint : combat 2D / 3D

Construire le comportement soi-même avec les actions **Attaquer en mêlée**, **Tirer avec une arme**, **Lancer un sort** et **Recharger le chargeur**, en liste ou dans le graphe WarNode. Aucun graphe de jeu préconfiguré n’est installé. Aucun composant Combat préconfiguré n’est nécessaire.

Dans une action, le sélecteur de cible désigne **l’acteur exécutant l’attaque**. `ID à viser` désigne la cible vers laquelle il attaque ; 0 conserve son orientation. Les dégâts, la portée, les ressources et les délais sont réglés sur l’action. La recharge reprend le profil du dernier tir, même si celui-ci a été refusé parce que le chargeur était vide.

Les conditions Récupération terminée, Munitions supérieures à et Mana supérieur à permettent de construire des branches. Une variable de résultat facultative indique si la commande a été acceptée ; ce n’est pas la garantie d’un impact après préparation. Pour réagir aux dégâts réels et aux morts, utiliser les événements de santé existants sur la victime.

Le même exécuteur applique les attaques des composants, des Blueprints et des scripts. Déclarer un Blueprint de combat retire l’ancienne attaque automatique du personnage, avant le traitement de son premier appui : aucun projectile historique ne se superpose à une mêlée sur F.

Validation : graphes compilés, réglages, équivalence avec l’exécution directe, recharge et conditions ; trois attaques successives sans composant Combat, Play/Stop, sauvegarde/réouverture et exports Web isolés en 2D/3D.
