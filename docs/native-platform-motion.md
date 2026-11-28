# Plateformes mobiles natives

Sélectionner un support rectangulaire sans rotation, puis ajouter **Plateforme mobile · Aller-retour** dans Component. L’action ajoute les collisions et configure le Rigidbody cinématique requis ; elle réutilise le transport existant du personnage 3D et le contrôleur de plateforme 2D.

- **Course X** et **Course Y / Z au sol** : distance relative en unités de scène (64 unités = 1 m en 3D).
- **Course verticale** : dénivelé en mètres en 3D. En 2D, utiliser Course Y pour l’axe vertical de l’écran.
- **Durée aller** : temps pour atteindre l’extrémité ; la même durée sert au retour. Désactiver le composant met son trajet en pause.

La plateforme respecte les collisions partagées. La course est limitée par un obstacle ou le manque de place pour le personnage, notamment sous un plafond. Le personnage peut sauter et quitter le support. Ce lot concerne la translation des supports rectangulaires alignés aux axes : rotation et vitesses au-delà de 2000 unités/s sont refusées explicitement.

Le trajet sauvegarde son origine et sa phase avec une version d’état ; la reprise continue le même aller-retour. Un état de version inconnue est conservé et signalé, sans écrasement. Stop restaure le Transform et les données d’auteur. Il n’y a pas de second contrôleur de déplacement ni de seconde boucle physique.

Validation : aller-retour et transport en 2D/3D, mur bloquant puis retiré, pause/reprise, sauvegarde du trajet, saut, plafond et véritable monde Rapier. Les parcours Chromium observent le déplacement réel du support et du joueur dans Play 2D/3D, puis les deux exports Web isolés ; Stop et sauvegarde/réouverture conservent les données.
