# Extension RTS : économie, production, quartier général, adversaire (30 novembre 2026)

Complète ce que le moteur avait déjà pour le RTS (Unité tactique, ordres avec A*, formations, groupes de contrôle, brouillard de guerre). Tout fonctionne en 2D et en 3D, dans l'éditeur (Tester), le lecteur et les jeux exportés.

## Composants (Add Component › Navigation › RTS)

| Composant | Rôle |
| --- | --- |
| **RTS · Gisement de ressource** | Réserve (or, bois, minerai… le nom est libre) vidée trajet après trajet. Une fois vide : disparaît, est détruit ou reste. |
| **RTS · Récolteur** | Va seul au gisement le plus proche, récolte, rapporte au dépôt de son équipe, recommence. Un ordre donné par le joueur passe avant ; le travail reprend ensuite. |
| **RTS · Dépôt** | Point de dépôt de l'équipe (toutes ressources ou une seule). |
| **RTS · Production d'unités** | Caserne ou usine : paie le coût, attend la durée, fait apparaître une copie de l'unité modèle, l'envoie au point de ralliement. File d'attente, production continue, signal à chaque unité. |
| **RTS · Quartier général** | Ressources de départ, population maximale, dépôt. Sa destruction donne la défaite (le mien) ou la victoire (le dernier QG ennemi). |
| **RTS · Commandant adverse** | Adversaire automatique : lance la production quand il peut payer, envoie des vagues sur les bâtiments et unités des autres équipes. |
| **RTS · Minicarte** | Minicarte en jeu : unités et bâtiments par équipe, gisements. |

Équipes : champ `team` de l'objet (ou `aiFaction`), comme dans le reste du moteur ; sans équipe, un objet est « player ». Les objets ennemis portent le tag `enemy` pour que les unités du joueur les attaquent d'elles-mêmes.

## Dans l'éditeur

- **GameObject › RTS** : Quartier général, Caserne, Dépôt, Gisement, Ouvrier, Soldat, Commandant adverse, Minicarte.
- **GameObject › RTS › Kit de départ RTS (jouable)** : ajoute à la scène ouverte deux bases face à face, des ouvriers, un gisement chacune, les unités modèles (inactives), l'adversaire et la minicarte. Les objets existants ne sont pas touchés ; une seule étape d'annulation.

## En jeu

- Barre du haut : stock et population de l'équipe du joueur.
- Clic sur un bâtiment de production : panneau « Former · unité (coût) », file, progression, Annuler.
- Clic gauche : sélection d'unités et de bâtiments ; clic droit : déplacement, ou attaque sur un ennemi (vérifié avec de vrais clics en 2D et en 3D).

## Blueprint et nœuds

Les mêmes entrées apparaissent dans l'éditeur de Blueprint et dans le graphe de nœuds (groupe « RTS · Économie ») :

- Instructions : **RTS · Produire des unités**, **RTS · Annuler la production**, **RTS · Ajouter une ressource à l'équipe de la cible** (en plus de « Ordre RTS » déjà présent).
- Conditions : **RTS · Stock de l'équipe au moins égal à**, **RTS · Place disponible dans la population**.
- Le stock est aussi une variable Blueprint ordinaire : `rts_<équipe>_<ressource>` (par exemple `rts_player_gold`), ainsi que `rts_<équipe>_supply` et `rts_<équipe>_supplyCap`. Un texte d'interface lié à cette variable l'affiche.

## Scripts (WarScript, JavaScript, TypeScript)

Les appels agissent sur l'objet qui porte le script et sur son équipe.

| Appel | Effet |
| --- | --- |
| `RTS.Team()` | Nom de l'équipe |
| `RTS.Stock("gold")`, `RTS.AddResource("gold", 50)`, `RTS.Pay("gold", 50)` | Lire, ajouter, payer (renvoie vrai si payé) |
| `RTS.Supply()`, `RTS.SupplyCap()` | Population actuelle et maximale |
| `RTS.Train(n)`, `RTS.CancelTraining()`, `RTS.Queue()`, `RTS.Progress()` | File de production du bâtiment |
| `RTS.MoveTo(x, y)`, `RTS.AttackMoveTo(x, y)`, `RTS.Attack(id)`, `RTS.Follow(id)`, `RTS.Hold()`, `RTS.Stop()` | Ordres de l'unité |
| `Particles.Play()`, `Particles.Stop()`, `Particles.Emit(n)` | Particle System de l'objet |

En JavaScript et TypeScript : `ctx.RTS.Train(1)`. Un appel mal formé lève une erreur claire et n'a aucun effet. Dans le bac à sable des scripts non approuvés, seuls les ordres et l'économie passent comme commandes ; les lectures viennent de l'état de l'image en cours.

## Corrections apportées aux ordres RTS existants

Trouvées en jouant des parties entières ; elles valent pour tous les jeux RTS du moteur :

- Avec un obstacle solide dans la scène, une unité s'arrêtait à quelques pixels de sa destination et gardait son ordre pour toujours ; les étapes mises en file (Maj) ne démarraient jamais.
- Une unité tombée bloquait le passage des vivants, jusqu'à figer une vague entière.
- Une unité à portée de tir mais sans vue dégagée restait immobile ; elle se rapproche maintenant.
- Un objet inactif portant une Unité tactique (une unité modèle) pouvait encore tirer et se déplacer ; il ne fait plus rien.

## Correction du même jour (trouvée avec l'extension FPS)

Dans le bac à sable des scripts non approuvés, `RTS.Team()` renvoyait « player » ou « enemy » même pour une autre équipe (donc `RTS.Stock()` lisait le mauvais stock), et `RTS.Queue()` / `RTS.Progress()` valaient toujours 0 : l'équipe et la file de production n'étaient pas transmises au bac à sable. Corrigé ; `tests/script-sandbox-extensions.test.mjs` exécute maintenant le vrai code du bac à sable. Les scripts approuvés (exécution directe) n'étaient pas touchés.

## Vérification

- Tests : `tests/rts-extension.test.mjs` (récolte, production, population, QG, commandant jusqu'à la défaite, minicarte, kit, API de script avec un vrai WarScript et un vrai script JavaScript, vraie séquence Blueprint).
- Chrome, projets neufs 2D et 3D, kit de départ joué pour de bon : l'or monte, un soldat formé par le bouton du jeu, vague ennemie à 30 s, partie menée jusqu'à l'écran « Partie terminée », Stop qui restaure la scène à l'identique.

## Limites

- Le kit de départ est volontairement simple : sans défense, la base tombe en une minute et quart. L'équilibrage est à faire par jeu.
- Commandant : choisit la cible la plus proche (ou bâtiments / unités d'abord). Pas de construction de bâtiments, de repli ni de défense de base.
- Pas de construction en jeu par les ouvriers, pas d'arbre de technologies ni d'améliorations.
- Minicarte : affichage seul, pas de clic pour déplacer la caméra.
- En 2D, la caméra de jeu ne défile pas quand il n'y a pas de personnage à suivre : à l'ajout du kit, la vue est dézoomée pour montrer tout le champ de bataille.
- Une seule file et un seul type d'unité par bâtiment de production.
- Le menu des nœuds est vérifié par test sur le catalogue qui l'alimente, pas en cliquant dans l'éditeur de graphe.
- Non vérifié : Edge réel, Firefox, GPU réel, partie en coop locale, jeu exporté contenant l'extension (les modules y sont inclus, la partie n'a pas été rejouée dans un ZIP).
