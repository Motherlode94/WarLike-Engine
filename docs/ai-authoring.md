# IA des ennemis et des NPC, choisie par l’auteur

Un modèle ne devient jamais un ennemi ou un NPC fonctionnel par sa catégorie ou par sa sélection. Il reste un objet visuel. L’auteur lui attribue un comportement par la méthode de son choix.

| Méthode | Configuration |
| --- | --- |
| Composant IA | Ajouter « IA · Perception et navigation », puis choisir comportement, relation, faction, perception et cible de suivi dans l’Inspector. |
| Script attaché | Appeler `AI` en WarScript ou `ctx.AI` en JavaScript/TypeScript. Aucun composant IA préconfiguré n’est requis. |
| Blueprint | Construire les événements et les actions IA dans la liste ou le graphe WarNode. Aucun composant IA préconfiguré n’est requis. |

Les trois méthodes atteignent les mêmes données et le même exécuteur 2D/3D. Elles ne requièrent pas de contrôleur joueur. Aucun nouveau template de jeu, personnage ou graphe préconstruit n’est installé.

Un nouveau composant IA est **neutre au repos**. Repos reste immobile ; Patrouille se déplace autour du point configuré ; Suivi rejoint un objet désigné et s’arrête à la distance au sol choisie ; Garde surveille puis revient à son poste ; Perception et poursuite acquiert les cibles selon vision, mémoire et factions. La relation Neutre n’engage pas de combat autonome ; Allié protège la relation avec le joueur ; Hostile permet de le considérer comme ennemi. Les membres d’une même faction sont protégés. Une cible de suivi supprimée ou désactivée arrête le suivi sans choisir un autre objet.

Les ennemis explicitement équipés de Combat utilisent mêlée, arme à feu ou magie via l’exécuteur commun, avec ses obstacles, ressources et délais. Les scripts et les Blueprints peuvent décider eux-mêmes des attaques. Les interactions et dialogues restent des comportements à ajouter explicitement : une IA ne crée ni marchand, ni quête, ni menu toute seule.

## Scripts

- `AI.Set("behavior", "autonomous")`, puis `AI.Set("relation", "hostile")` configure un ennemi ; `AI.Faction("guards")` choisit sa faction.
- `AI.Set("speed", 128)` règle la vitesse en unités de scène par seconde. Détection, vision, mémoire, recherche, portée, dégâts et délai d’attaque historique sont aussi réglables. Les booléens sont `enabled`, `pathfinding` et `requireLineOfSight`.
- `AI.Follow(40, 64)` suit l’objet 40 avec une distance d’arrêt de 64 unités ; aucun joueur n’est choisi implicitement.
- `AI.Patrol(0, 0, 130)` patrouille autour du point X/Y au sol. En 3D, Y désigne la coordonnée Z au sol.
- `AI.Target(40)` désigne une cible de combat ; `AI.Target(0)` la libère. Le comportement et la relation restent à choisir explicitement.
- `AI.Stop()` met le comportement au repos.
- `AI.Get("state")`, `targetId`, `followTargetId`, `visible`, `detected`, `awareness`, `faction` et les réglages lisent l’état. Une lecture ne crée pas de composant.

JavaScript/TypeScript s’exécute dans le Worker isolé : commandes appliquées dans l’ordre, lectures correspondant au dernier instantané reçu. Lire le résultat à l’image suivante. Les commandes sont contrôlées par le sandbox ; une erreur de paramètre ne crée pas d’IA partielle. Les scripts `examples/ai/Follow.wls`, `Follow.js`, `Follow.ts` et leur contrat `api.d.ts` sont à lire et adapter manuellement. L’API documentée concerne le runtime Web ; elle n’ajoute pas de nouvelle API au bridge C# natif.

## Blueprint

Actions : Choisir le comportement IA, Choisir la relation IA, Régler la vitesse IA, Suivre un objet, Arrêter le comportement IA et Définir le point de patrouille. Les conditions existantes de visibilité, cible acquise et état permettent de construire les décisions. Pour un nouveau NPC, commencer par ces actions explicites. Les anciennes actions et configurations IA gardent leurs conventions historiques pour les scènes déjà enregistrées.

L’Inspector ne crée plus de fiche hostile lors de la sélection. Une fiche d’identité déjà enregistrée est conservée ; le réglage Relation du composant IA prime sur elle. Les données anciennes ne sont pas migrées ou effacées.

Validation : équivalence composant/Blueprint/script, PNJ neutres, suivi interrompu, patrouille et combat ennemi avec protection des alliés ; navigateur réel pour l’Inspector, WarScript et Worker JavaScript, sans joueur imposé, en Play et export Web isolé 2D/3D, avec Stop et sauvegarde/réouverture. La navigation reste locale ; ce lot ne fournit pas de NavMesh global ou de réplication réseau certifiée.
