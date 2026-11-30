# Extension RTS : économie, production, construction, technologies, caméra, adversaire (30 novembre 2026)

Complète ce que le moteur avait déjà pour le RTS (Unité tactique, ordres avec A*, formations, groupes de contrôle, brouillard de guerre). Tout fonctionne en 2D et en 3D, dans l'éditeur (Tester), le lecteur et les jeux exportés.

Livrée en deux lots le même jour. Le second (construction en jeu, arbre de technologies, caméra de commandement, minicarte cliquable, souris dans les jeux 2D exportés, kit rééquilibré) est décrit à partir de « Second lot » plus bas ; les tableaux ci-dessous sont à jour des deux.

## Composants (Add Component › Navigation › RTS)

| Composant | Rôle |
| --- | --- |
| **RTS · Gisement de ressource** | Réserve (or, bois, minerai… le nom est libre) vidée trajet après trajet. Une fois vide : disparaît, est détruit ou reste. |
| **RTS · Récolteur** | Va seul au gisement le plus proche, récolte, rapporte au dépôt de son équipe, recommence. Un ordre donné par le joueur passe avant ; le travail reprend ensuite. |
| **RTS · Dépôt** | Point de dépôt de l'équipe (toutes ressources ou une seule). |
| **RTS · Production d'unités** | Caserne ou usine : paie le coût, attend la durée, fait apparaître une copie de l'unité modèle, l'envoie au point de ralliement. File d'attente, production continue, signal à chaque unité. |
| **RTS · Quartier général** | Ressources de départ, population maximale, dépôt. Sa destruction donne la défaite (le mien) ou la victoire (le dernier QG ennemi). |
| **RTS · Commandant adverse** | Adversaire automatique : lance la production quand il peut payer, envoie des vagues sur les bâtiments et unités des autres équipes. |
| **RTS · Minicarte** | Minicarte en jeu : unités et bâtiments par équipe, gisements, cadre de ce que montre la caméra. Clic gauche : la caméra y va. Clic droit : les unités sélectionnées y vont. |
| **RTS · Caméra de commandement** | La vue défile au clavier (flèches, WASD, ZQSD), quand le pointeur touche un bord de l'écran et en glissant avec le bouton du milieu ; la molette zoome. Réglages : vitesse, défilement aux bords, départ sur le quartier général du joueur, zoom (2D) ou distance (3D) de départ. |
| **RTS · Constructible** | Sur un bâtiment modèle (en général inactif) : les bâtisseurs de son équipe peuvent en poser des copies en jeu. Nom affiché, prix, durée, technologie requise, nombre maximal. |
| **RTS · Bâtisseur** | Sur une unité : pose un bâtiment, s'y rend et le construit. Se combine avec le Récolteur : l'ouvrier reprend la récolte ensuite. |
| **RTS · Chantier** | Bâtiment en construction (avancement 0 → 1). Tant qu'il n'est pas terminé il ne produit rien, ne sert pas de dépôt et n'apporte ni stock ni population. Ajouté seul aux bâtiments posés en jeu ; peut être mis à la main pour commencer une partie avec un chantier. |
| **RTS · Technologie** | Un objet = une technologie : prix, durée, technologie requise avant, bâtiment où elle se recherche (le quartier général par défaut), effet sur toute l'équipe. |

Équipes : champ `team` de l'objet (ou `aiFaction`), comme dans le reste du moteur ; sans équipe, un objet est « player ». Les objets ennemis portent le tag `enemy` pour que les unités du joueur les attaquent d'elles-mêmes.

## Dans l'éditeur

- **GameObject › RTS** : Quartier général, Caserne, Dépôt, Gisement, Ouvrier (récolte et construit), Soldat, Modèle constructible · Caserne, Modèle constructible · Dépôt, Technologie, Commandant adverse, Minicarte, Caméra de commandement.
- **GameObject › RTS › Kit de départ RTS (jouable)** : ajoute à la scène ouverte deux bases face à face, deux ouvriers et un gisement chacune, trois soldats pour le joueur, les modèles inactifs (soldat, caserne, dépôt), trois technologies (Armes I, Blindage I, Armes II qui demande Armes I), l'adversaire, la minicarte et la caméra. Les objets existants ne sont pas touchés ; une seule étape d'annulation.

## En jeu

- Barre du haut : stock et population de l'équipe du joueur.
- Clic gauche : sélection d'unités et de bâtiments (Maj ou Ctrl pour en ajouter), entourés d'un cadre vert (rouge pour l'adversaire). Clic droit : déplacement, attaque sur un ennemi, ou reprise d'un chantier par les bâtisseurs sélectionnés. Les ordres ne vont qu'aux unités de l'équipe du joueur.
- Panneau du bas, selon la sélection :
  - bâtiment de production : « Former · unité (coût) », file, progression, Annuler ;
  - bâtiment de recherche (le quartier général pour les technologies sans bâtiment) : « Rechercher · nom (coût) », avancement et annulation pendant la recherche, « ✓ nom » une fois acquise ; une seule recherche à la fois par bâtiment ;
  - ouvrier : « Construire · bâtiment (coût) ». Le bouton arme la pose : un cadre suit le pointeur, vert si l'emplacement est libre, rouge sinon (bâtiment, gisement, décor solide ou unité) ; clic gauche pour poser, clic droit ou Échap pour annuler. Le prix est payé à la pose ;
  - chantier : avancement et « Annuler le chantier » (le prix est rendu).
- Un chantier est grisé et porte une barre d'avancement. Deux ouvriers construisent deux fois plus vite. Un ouvrier à qui l'on donne un autre ordre quitte le chantier, qui attend.
- Caméra : flèches / WASD / ZQSD, bords de l'écran, bouton du milieu, molette. Elle ne sert que si la scène n'a ni personnage à suivre ni objet Caméra. Une scène RTS sans le composant Caméra défile quand même, avec les réglages par défaut et sans changer la vue de départ.
- Dans une partie sans personnage, le cadre « PLAY MODE · HP » et les aides de marche des jeux 2D ne s'affichent plus ; l'aide du bas rappelle les commandes RTS.

## Blueprint et nœuds

Les mêmes entrées apparaissent dans l'éditeur de Blueprint et dans le graphe de nœuds (groupe « RTS · Économie ») :

- Instructions : **RTS · Produire des unités**, **RTS · Annuler la production**, **RTS · Ajouter une ressource à l'équipe de la cible**, **RTS · Rechercher une technologie** (par son nom, dans l'équipe de la cible), **RTS · Construire un bâtiment** (la cible est le bâtisseur ; ID du modèle et position), en plus de « Ordre RTS » déjà présent.
- Conditions : **RTS · Stock de l'équipe au moins égal à**, **RTS · Place disponible dans la population**, **RTS · Technologie acquise par l'équipe**.
- Une technologie acquise est aussi une variable : `rts_<équipe>_tech_<nom>` vaut 1 (nom en minuscules, les caractères autres que lettres et chiffres remplacés par `_` : `rts_player_tech_armes_i`). Le chantier et la technologie émettent chacun un signal quand ils sont terminés (champ « Signal émis »).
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
| `RTS.Research("Armes I")`, `RTS.HasTech("Armes I")`, `RTS.ResearchProgress("Armes I")` | Lancer une recherche de son équipe, savoir si elle est acquise, avancement de 0 à 1 |
| `RTS.Build(idDuModèle, x, y)`, `RTS.IsBuilding()`, `RTS.BuildProgress()` | Un bâtisseur pose un bâtiment de son équipe ; est-il sur un chantier ; avancement du chantier (1 pour un bâtiment terminé) |
| `Particles.Play()`, `Particles.Stop()`, `Particles.Emit(n)` | Particle System de l'objet |

En JavaScript et TypeScript : `ctx.RTS.Train(1)`. Un appel mal formé lève une erreur claire et n'a aucun effet. `RTS.Research` et `RTS.Build` ne renvoient rien et ne font rien si l'équipe ne peut pas payer ou si la place est prise : lire `RTS.HasTech` ou `RTS.IsBuilding` pour savoir. Dans le bac à sable des scripts non approuvés, seuls les ordres, l'économie, la recherche et la construction passent comme commandes ; les lectures viennent de l'état de l'image en cours.

## Corrections apportées aux ordres RTS existants

Trouvées en jouant des parties entières ; elles valent pour tous les jeux RTS du moteur :

- Avec un obstacle solide dans la scène, une unité s'arrêtait à quelques pixels de sa destination et gardait son ordre pour toujours ; les étapes mises en file (Maj) ne démarraient jamais.
- Une unité tombée bloquait le passage des vivants, jusqu'à figer une vague entière.
- Une unité à portée de tir mais sans vue dégagée restait immobile ; elle se rapproche maintenant.
- Un objet inactif portant une Unité tactique (une unité modèle) pouvait encore tirer et se déplacer ; il ne fait plus rien.

## Correction du même jour (trouvée avec l'extension FPS)

Dans le bac à sable des scripts non approuvés, `RTS.Team()` renvoyait « player » ou « enemy » même pour une autre équipe (donc `RTS.Stock()` lisait le mauvais stock), et `RTS.Queue()` / `RTS.Progress()` valaient toujours 0 : l'équipe et la file de production n'étaient pas transmises au bac à sable. Corrigé ; `tests/script-sandbox-extensions.test.mjs` exécute maintenant le vrai code du bac à sable. Les scripts approuvés (exécution directe) n'étaient pas touchés.

## Second lot : ce qui a changé et pourquoi

### Construction en jeu

Un modèle est un bâtiment ordinaire de la scène qui porte « Constructible » ; inactif, il n'existe pas dans la partie. À la pose, le moteur en fait une copie active avec le composant « Chantier », le dixième de ses points de vie et une couleur grisée ; les points de vie montent avec l'avancement. Tout est écrit dans les objets eux-mêmes (avancement, chantier de chaque ouvrier), donc une partie sauvegardée reprend le chantier où il en était.

### Technologies

Effets disponibles : dégâts, portée, vitesse, points de vie des unités, points de vie des bâtiments, capacité des récolteurs, vitesse de production (en %), population maximale (nombre, par quartier général), ou aucun effet (la technologie ne sert alors qu'à débloquer). Une production (« Technologie requise » sur la Production) ou un modèle constructible peut exiger une technologie ; tant qu'elle manque, rien n'est payé.

L'effet est appliqué aux unités présentes, aux unités modèles (donc à toutes celles produites ensuite) et à toute unité qui rejoint l'équipe plus tard. Chaque objet garde la liste de ce qu'il a reçu (`rtsUpgrades`), ce qui évite toute double application, y compris après un chargement de partie. Tout est remis en l'état à Stop, comme le reste de la scène.

### Commandant adverse

Deux cases, décochées par défaut (un commandant enregistré avant ce lot se comporte donc comme avant) : « Construire des bâtiments » (il pose près de son quartier général chaque modèle de son équipe, une fois, ou jusqu'au maximum indiqué) et « Rechercher les technologies ». Quand il veut l'un ou l'autre et que son armée fait déjà deux vagues, il arrête de former des unités le temps de réunir le prix.

### Corrections trouvées en chemin

- **Jeux 2D exportés et lecteur : la souris RTS ne faisait rien.** La sélection et les ordres au clic étaient écrits dans le code de l'éditeur, que le lecteur ne charge pas. Un RTS 2D exporté ne pouvait donc ni sélectionner ni commander, ni ouvrir le panneau d'un bâtiment (la 3D n'était pas concernée). Le code est maintenant le même partout (`js/core/rts-play-2d.js`) ; vérifié par de vrais clics dans un jeu exporté.
- **Ordres aux unités adverses.** On pouvait sélectionner une unité ennemie et lui donner un ordre. Dans une scène qui a des quartiers généraux (donc des équipes déclarées), les ordres ne vont plus qu'aux unités du joueur. Une scène sans quartier général garde l'ancien comportement.
- **Clic avalé par le décor en 2D.** Un objet de fond dessiné par-dessus une unité prenait le clic ; la sélection cherche maintenant l'unité ou le bâtiment sous le pointeur.
- **Scripts non approuvés : une commande refusée arrêtait tous les scripts.** Par exemple `RTS.Attack` sur une cible morte entre-temps. L'erreur est maintenant celle du script qui a envoyé la commande, les autres continuent (comme en exécution directe).
- **Vue 3D sans personnage.** La molette limitait la distance à 16 m, trop peu pour un champ de bataille. La caméra de commandement va de 6 à 90 m et n'applique pas le rapprochement automatique prévu pour la caméra qui suit un personnage (un bâtiment entre la caméra et le sol l'aurait déclenché).
- **Affichage.** La barre du stock recouvrait la ligne d'aide qui apparaît quand des unités sont sélectionnées ; elle est placée dessous.

## Vérification

- Tests : `tests/rts-extension.test.mjs` (premier lot), `tests/rts-expansion.test.mjs` (construction, placement, chantiers, sauvegarde en cours de chantier, technologies et leurs effets, exigences, commandant, caméra, souris 2D, panneau, scripts, Blueprint, kit et déroulement d'une partie), `tests/script-sandbox-extensions.test.mjs` (vrai code du bac à sable).
- `npm run test:rts:browser` (`scripts/test-rts-extension-browser.mjs`) joue le kit dans Chrome avec la vraie souris et le vrai clavier, quatre fois : 2D et 3D, dans l'éditeur et en jeu exporté (ZIP produit par le moteur, 740 fichiers, servi seul, aucune requête externe). À chaque fois : départ sur le quartier général, défilement à la flèche puis au bord de l'écran, molette, clic sur la minicarte, sélection d'un ouvrier au clic, dépôt refusé sur le quartier général puis posé sur un emplacement libre et construit, « Armes I » recherchée (dégâts des soldats × 1,25), ordre au clic droit sur le sol puis sur la minicarte ; dans l'éditeur, Stop restaure la scène et la vue à l'identique. L'adversaire est mis en attente pour ce test, et chaque étape attend un état du jeu, jamais une durée. Les quatre passages réussissent ; captures regardées. Avec le rendu logiciel du navigateur de test, compter une quinzaine de minutes pour les quatre ; `node scripts/test-rts-extension-browser.mjs 2d export` n'en joue qu'un.
- Anciens projets, dans Chrome : le kit tel que le premier lot le créait (2D et 3D) est rouvert à l'identique ; l'Inspector affiche les nouveaux champs avec la valeur qui correspond à l'ancien comportement et n'écrit rien ; en jeu : 200 or, même vue de départ, la caserne forme comme avant, les ouvriers n'ont pas de menu de construction, rien des nouveaux systèmes ne démarre ; Stop puis nouvelle sauvegarde identiques octet pour octet. Une scène 2D d'avant l'extension (deux unités tactiques, pas de quartier général) : la vue ne défile pas, les deux unités sélectionnées obéissent comme avant.
- Déroulement d'une partie sur le kit, par simulation avec les vrais modules, en 2D et en 3D : joueur inactif, base perdue vers 3 minutes (75 secondes avant ce lot) ; joueur qui ne fait que former des soldats, base toujours debout après 15 minutes ; attaque lancée à 1 ou 3 minutes, victoire vers 3 minutes. Le test automatique vérifie les deux premiers cas (au moins 150 s, puis 5 minutes).

## Limites

- Kit : l'équilibrage reste sommaire. Une attaque groupée lancée tôt gagne facilement ; l'adversaire ne se replie pas et ne défend pas sa base.
- Commandant : choisit la cible la plus proche (ou bâtiments / unités d'abord). Il construit et recherche dans l'ordre des objets de la scène, sans stratégie. Non vérifié : qu'il reconstruise un bâtiment détruit (le code le prévoit).
- Construction : l'emplacement est un rectangle droit, sans rotation ; pas de modèle fantôme en 3D, seulement son contour au sol ; une unité sur l'emplacement le refuse (elle n'est pas écartée) ; un ouvrier n'a qu'un chantier à la fois, sans file ; pas de réparation des bâtiments abîmés. Sur un terrain en relief, non vérifié.
- Technologies : une seule recherche à la fois par bâtiment ; les effets sont des pourcentages sur les valeurs des composants ; deux noms qui ne diffèrent que par la ponctuation ou les accents sont la même technologie. Une ressource dont le nom commence par `tech_` n'apparaît pas dans la barre du stock.
- Caméra : pas de rotation de la vue en jeu. Le défilement aux bords demande que le pointeur soit sur le jeu : en fenêtre, il s'arrête quand le pointeur sort ; dans l'éditeur, les tout premiers pixels sont sous les séparateurs de panneaux. En 3D, le cadre de la minicarte est approximatif. Au chargement d'une partie sauvegardée, la vue peut revenir sur le quartier général.
- Sélection : au clic seulement (Maj ou Ctrl pour ajouter), pas de rectangle de sélection dans cette extension. Écran tactile : pose de bâtiment et défilement aux bords supposent une souris.
- Panneau du bas : dans une petite fenêtre il couvre le bas du jeu ; la minicarte permet de recentrer.
- Une seule file et un seul type d'unité par bâtiment de production.
- Sauvegarde de partie : chantier, ouvriers et technologies sont repris (testé en rejouant une sauvegarde par les modules) ; non rejoué dans le navigateur avec les touches de sauvegarde. D'après le code, une unité payée en cours de production est payée une seconde fois après un chargement (déjà le cas avant ce lot ; non rejoué).
- Le menu des nœuds est vérifié par test sur le catalogue qui l'alimente, pas en cliquant dans l'éditeur de graphe.
- Non vérifié : Edge réel, Firefox, Safari, GPU réel, partie en coop locale.
