# Construire son jeu sans scène ou rôle prédéfini

Le menu Game ne propose plus de scène démo, Hero Forge, Survie ou Aventure. Les boutons étaient ajoutés au démarrage par les modules de HUD ; ces injections ont été supprimées, ainsi que le raccourci de démonstration, sa galerie et le menu de règles de jeu prédéfinies. Les HUD nécessaires aux composants présents dans les projets restent actifs en Play et dans l’export Web.

L’Inspector ne propose plus de Gameplay Recipes. Blueprint conserve l’édition des événements, actions, conditions, fonctions et variables ; son onglet « Mes comportements » sert à importer et exporter les comportements de l’auteur. Les kits de joueur, conducteur, véhicule, infecté, profils de touches par jeu et le générateur de mission préconstruite ne sont plus proposés. Un nouveau comportement commence sans action. L’ajout manuel des composants, des scripts et des graphes reste disponible.

Sélectionner un personnage 2D ne lui attribue plus silencieusement l’équipe 1. Play n’assigne plus d’équipe, santé initiale ou point de réapparition aux modèles lorsqu’aucun Game Mode n’est configuré. Le menu de création ne propose plus de joueur 2D déjà contrôlable. L’auteur crée ses objets et leur ajoute les comportements souhaités. Les modèles 2D ne présentent plus de contrôleur ou Collider fantôme dans l’Inspector. Les Colliders installés ont un seul panneau dans l’Inspector ; les personnages bruts n’affichent plus de Collider implicite ni de second panneau hérité.

Aucun projet n’est effacé ou réécrit par ce retrait d’interface. Les objets, scènes, scripts, graphes, anciens composants et données inconnues déjà enregistrés sont conservés. Les générateurs internes utilisés par les tests de compatibilité restent séparés des commandes proposées dans l’éditeur.

Validation : projets neufs vides, absence réelle des anciennes entrées dans le DOM, navigation Game/Inspector/Blueprint sans mutation, création manuelle d’un comportement vide, conservation d’une scène Hero Forge existante, Play/Stop, sauvegarde/réouverture et exports Web isolés 2D/3D. Les vérifications historiques configurent explicitement leurs composants de test.
