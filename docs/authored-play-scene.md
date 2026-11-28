# Projets vides et modèles sans gameplay implicite

Un nouveau projet 2D ou 3D contient zéro GameObject. Aucun joueur, caméra, terrain, lumière ou scène de jeu préconstruite n’est injecté. Play utilise les objets réellement présents dans la scène, avec leurs IDs ; il ne crée plus de joueur de test invisible dans l’éditeur.

Ajouter un modèle fournit sa représentation visuelle et son Transform. Les géométries solides reçoivent un Collider ; les personnages, armes et effets n’acquièrent pas de collision ou de comportement par leur seule catégorie. Les animations ne démarrent pas automatiquement. La sélection dans l’Inspector ne doit pas attacher de contrôleur, statistiques, IA, véhicule, arme, pickup, construction ou logement.

Les comportements se construisent explicitement par les composants, les scripts ou les Blueprints. Chaque méthode reste disponible. Une scène sans joueur exécute aussi ses événements de démarrage et ses intervalles et peut être exportée.

Les objets et paramètres explicitement enregistrés dans les projets existants sont conservés ; Stop restitue la scène d’origine. Les anciennes scènes qui comptaient uniquement sur la catégorie d’un modèle pour obtenir un joueur, une arme ou un véhicule doivent désormais configurer ce comportement explicitement. Aucune migration destructive n’est effectuée.

Validation : tests unitaires des projets vides, des familles du catalogue et de l’import JSON ; navigateur réel pour la sélection des modèles, leur inertie sous les touches de jeu, Play/Stop, sauvegarde/réouverture et exports Web isolés en 2D et 3D. Les tests historiques créent explicitement les objets dont ils ont besoin.
