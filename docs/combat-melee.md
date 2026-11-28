# Combat configurable : mêlée 2D / 3D

Ajouter **Combat** au personnage, régler dégâts, portée, angle, préparation, récupération et coût en endurance. La portée utilise les unités de scène (64 = 1 m en 3D). F déclenche un coup par appui ; une action Input Actions personnalisée nommée `attack` peut remplacer F.

La cible est choisie dans le cône devant l’acteur. À l’impact, portée, obstacles, altitude en 3D, faction et activation sont revérifiés. Un coup consomme une seule fois son endurance. Le bouclier et l’invulnérabilité du contrat de santé natif sont respectés. Le composant prend en charge l’attaque du personnage : les anciennes attaques automatiques ne se superposent pas.

Composant, script et Blueprint sont des méthodes d’authoring distinctes. Ils fourniront des profils au même exécuteur ; le composant Combat n’est pas un prérequis pour les deux autres méthodes. Les projets sans ce composant conservent leurs comportements existants.

Validation : tests de géométrie et d’impact, Inspector réel, Play/Stop, sauvegarde et réouverture, données inconnues préservées et export Web isolé en 2D/3D. Les cibles de la scène de test utilisent des volumes simples ; cela ne certifie pas des animations ou des hitboxes os par os sur tous les assets.
