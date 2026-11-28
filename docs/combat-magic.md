# Magie et protections 2D / 3D

Le profil `magic` propose `bolt` (projectile à vitesse configurable) et `nova` (zone autour du lanceur). Configurer mana maximum et initial, coût, régénération, préparation, récupération, portée, vitesse et rayon. Le mana est dépensé au début du sort ; une interruption ne rembourse pas son coût. Une scène chargée ne reprend pas un projectile de l’ancienne scène.

Les projectiles balaient le segment parcouru à chaque image et s’arrêtent au premier obstacle ou corps. La nova respecte les obstacles, factions et distances, y compris l’altitude en 3D. Le composant **Combat · Résistances** réduit les dégâts physiques ou magiques de 0 à 100 %. Le contrat de santé conserve les boucliers, l’invulnérabilité et les compétences de défense existantes.

Une IA utilisant le composant Combat emploie le même exécuteur au lieu d’ajouter ses anciens dégâts de contact. Sa perception et sa navigation restent réglées dans son composant IA. Le chargeur vide peut déclencher sa recharge ; elle respecte endurance, mana et récupération comme le joueur.

Les effets visuels et les actions Animator accompagnent les attaques. Les clips et apparences disponibles dépendent des assets choisis ; aucun pack d’animations ou modèle d’arme n’est ajouté par ce lot.

Validation : impacts uniques, couvertures fines, résistances, alliés, interruption du lanceur, changement de scène et mana ; Play/Stop, sauvegarde/réouverture et export Web isolé en 2D/3D.
