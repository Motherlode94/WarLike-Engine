# Combat natif entre factions

La sélection de cible de GX.07 est utilisée par les boucles natives Play 2D et 3D, également présentes dans le lecteur Web exporté. Les PNJ n’ont plus besoin d’un script parallèle pour trouver un adversaire autre que le joueur.

## Construire une rencontre

1. Ajouter **Stats** et **IA · Perception et navigation** aux personnages combattants.
2. Donner une **Faction personnalisée** identique aux alliés et différente aux adversaires. Les Blueprints existants **IA · Définir faction** et les instructions `setAiFaction` restent utilisables.
3. Régler le rayon de détection, le champ de vision, la portée, les dégâts et le délai entre attaques. Activer **Vision bloquée par les obstacles** pour empêcher l’acquisition à travers un mur. Même lorsque cette option est désactivée, le coup de mêlée ne traverse pas un obstacle.
4. Démarrer Play. En mode automatique, l’IA acquiert le plus proche adversaire détecté. Elle conserve une cible encore détectée, puis peut en acquérir une autre si celle-ci disparaît ou n’est plus perçue.

Une cible imposée par Blueprint reste prioritaire. Si cet objet est absent, mort, inactif ou allié, l’IA ne se rabat pas sur le joueur. **Effacer la cible IA** rétablit l’acquisition automatique.

Les projets anciens sans factions explicites conservent l’hostilité historique envers le joueur. Un joueur explicitement déclaré garde la priorité sur les personnages génériques, quel que soit l’ordre de la hiérarchie. La mort ou l’entrée dans un véhicule ne transfère pas son contrôle à un PNJ. Les personnages anciens sans rôle explicite conservent leur résolution de secours.

## Comportement vérifié

- Entités désactivées, détruites, éliminées ou masquées par un véhicule/une maison exclues du combat IA ; cible alliée protégée.
- Recherche à la dernière position observée ; pas de mise à jour de cette position lorsque la cible est derrière un mur.
- Distances et visibilité en mode 2D/3D explicite ; le composant Combat ne peut pas frapper avec une portée de zéro.
- Déplacements 3D par les collisions partagées, avec Rapier dans la session active.
- Un appui bref sur la lampe Horror est consommé depuis les événements de touches du moteur, même si la touche est relâchée avant l’image suivante. Les commandes personnalisées sont respectées.

La navigation reste celle du moteur actuel : ce lot n’ajoute pas de NavMesh, de navigation verticale ou de nouveau système d’armes. Les dommages explicitement appliqués par un script ou un Blueprint conservent leur propre intention ; la protection des factions décrite ici concerne les attaques natives.

## Validation

- `tests/hostile-target-runtime.test.mjs` : combat réel via `updateAi`, stabilité/changement de cible, états inactifs, cible imposée, mémoire, altitude et identité du joueur.
- `tests/horror-survival.test.mjs` : appui bref remappé et maintien de touche sans double basculement.
- `scripts/test-editor-tree-browser.mjs` : anciennes sauvegardes v3 et projets récents, 2D/3D, sauvegarde/rechargement/réouverture/préparation de l’export ; boutons Play/Stop, lampe, combat entre PNJ avec joueur placé après les PNJ et restauration exacte de la scène.
- `scripts/test-exported-game-browser.mjs` : vraie archive isolée dans Chromium, requêtes externes bloquées, combat PNJ dans la boucle native, collisions, scripts, sauvegarde/rechargement et stockage des assets.
- Ces deux parcours attendent la résolution et le résultat réel de leurs conditions asynchrones avec `scripts/browser-condition.mjs`. Un objet Promise ne suffit plus à valider une attente.
