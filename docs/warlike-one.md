# WARLIKE ONE · scène 3D native

La scène du jeu [WARLIKE ONE](https://github.com/Motherlode94/WARLIKE-ONE) reconstruite dans WarLike Engine avec la même disposition et les mêmes objets, sous forme de GameObjects ordinaires et de Blueprint Sequences éditables.

## Ouvrir la scène

- Lien direct : https://warlike-engine.pages.dev/?open=warlike-one
- ou Hub → bouton **◈ WARLIKE ONE** (à côté de « Nouveau projet »)
- ou nouveau projet 3D → **↑ Import JSON** → `examples/warlike-one/warlike-one.scene.json`.

La vue 3D se cadre sur le joueur, au début de l’entraînement. **Tester** lance la partie.

Le constructeur `createWarlikeOneScene` (`js/core/warlike-one-scene.js`) est aussi enregistré dans `loadAuthoredDemo` sous l’identifiant `warlikeone`. Le fichier JSON est régénéré par `node scripts/build-warlike-one-scene.mjs` (`--check` pour vérifier qu’il est à jour).

## Contenu (273 objets)

- **Entraînement** (plateforme suspendue au sud) : balise d’arrivée → caisse du blaster (E) → trois cibles → arène avec abris, deux drones et un marcheur → trousse de soin → gardien de la porte → porte WARLIKE ONE (E) qui téléporte le joueur dans le hub. Quatre barrières d’énergie et une barrière rouge s’ouvrent par signaux (`one:gate1` à `one:gate4`, `one:portal`).
- **Hub** (au nord, 80 × 80 m) : place centrale, fontaine et hologramme qui cite les sagas, bancs, routes, jardins, rambardes, six districts (ENGINE, MODELISER, LIBRARY, HEART NEXUS, STUDIO, BUSINESS) avec tours, bandeaux néon, antennes, entrées interactives, lampadaires, skyline Kenney City Kit.
- **Véhicules** : six voitures garées le long des routes, un bus à l’arrêt sud, quatre voitures « Circulation » (dans WARLIKE ONE elles roulent sur la boucle de routes, freinent et klaxonnent devant le joueur) et la navette de largage de l’entraînement (Quaternius Cars, Public Transport, Kenney Space Kit).
- **Personnages** : les 17 personnages WarLike devant leur district (modèles Quaternius Ultimate Animated Character) et Monsieur Carlin.
- **Découvertes** : cinq fragments, caisses, note de Nalia, plan de WARLIKE ONE, scène de concert SEVEN.

Modèles : Quaternius Cyberpunk Game Kit et Ultimate Animated Character, Kenney Blaster Kit et City Kit Commercial, primitives du catalogue — tous déjà inclus dans l’Engine (CC0).

## Le jeu WARLIKE ONE tourne sur le moteur (29 novembre 2026)

WARLIKE ONE n'est plus un programme three.js séparé : https://warlike-one.pages.dev intègre le **lecteur de l'Engine** (`play.html`, module `js/play-scene.js`), c'est-à-dire le même runtime que « Tester » et que l'export Web. Même personnage, mêmes règles, même HUD, même physique que dans l'éditeur.

- `play.html?game=warlike-one` : scène officielle, construite par `createWarlikeOneScene` (le module que l'éditeur utilise), donc jamais décalée par rapport à l'éditeur.
- `play.html?game=warlike-one&live=1` : scène telle qu'elle est dans l'éditeur. « ◈ Jouer dans WARLIKE ONE » envoie au jeu la définition de jeu (`prepareGameDefinition`, la même que pour l'export) ; la page du jeu la relaie au lecteur par `postMessage`. Origines acceptées : WARLIKE ONE et l'Engine (et `localhost`).
- `_headers` autorise l'intégration de `play.html` dans une iframe depuis `warlike-one.pages.dev` uniquement.
- **WarLike Originals** : les 8 modèles du store (WarLike Modular Starter, CC0) sont dans le catalogue (`js/assets/warlike-original-models.js`, `assets/free/warlike/modular-starter/`). La scène affiche les vrais modèles ; il n'y a plus de boîtes violettes.

Mesure sur la même machine (Chrome, rendu logiciel, 1280 × 720) : 123 appels de dessin par image avec le moteur contre 453 pour l'ancienne version three.js, et environ 4 fois plus d'images par seconde. Non mesuré sur un vrai GPU.

**Choix du personnage** (recréé dans l'Engine) : le joueur porte le composant **Character Select** (`js/core/character-select.js`, écran `js/runtime/ui/character-select-ui.js`). Au lancement, il choisit parmi les 17 personnages WarLike du hub (tag `warlike-one-persona`) ; il joue avec ce modèle, le personnage choisi quitte la scène, le choix est mémorisé dans le navigateur et la touche **P** permet de rechoisir. C'est un composant générique : n'importe quel projet peut l'ajouter au joueur et taguer ses personnages. Différence avec l'ancienne version : pas de recoloration par personnage (peau, cheveux, tenue), pas de pseudo, pas de point de départ par district.

**Circulation** (recréée dans l'Engine) : les quatre voitures « Circulation » portent un **Spline Animate** en boucle sur les routes du hub. Trois options ajoutées au composant, utilisables dans tout projet : *Démarrer au point du chemin le plus proche*, *Céder le passage* (distance de freinage devant le joueur et derrière un autre objet du même chemin) et *Signal de klaxon*. Le klaxon joue un son (instruction Blueprint **playSound**). Différence avec l'ancienne version : les voitures en circulation ne sont pas solides.

**Journal des découvertes** (recréé dans l'Engine) : les 12 découvertes sont des notes du journal d'aventure du joueur (touche **J**). Une note qui porte un **indice** (`hint`) apparaît avant d'être trouvée, sous la forme « À découvrir » avec son indice, et le journal affiche le compte « Découvertes · n / 12 ». Les notes sans indice des autres projets gardent leur comportement.

**Portes des districts** (recréées dans l'Engine) : nouvelle instruction Blueprint **openLink** (« Proposer un lien web »). La porte ne peut pas ouvrir une page toute seule : elle propose le lien, le domaine est affiché, et le joueur l'ouvre lui-même par un clic ou la touche **O**, dans un nouvel onglet. Adresses `https` uniquement.

Ce que l'ancienne version three.js faisait et que la scène de l'Engine ne fait pas : recoloration et pseudo des personnages, point de départ par district, Monsieur Carlin qui suit le joueur, animation du concert, sauvegarde automatique des découvertes (ici : F5 / F9). L'ancienne version reste jouable sur `https://warlike-one.pages.dev/classic.html`.

## Éditer le jeu depuis l’Engine

Comme UEFN pour Fortnite : la scène de l’Engine est le monde du jeu, et le jeu dépend de l’Engine. Au lancement, WARLIKE ONE lit `examples/warlike-one/warlike-one.scene.json` directement sur https://warlike-engine.pages.dev (CORS ouvert par `_headers` sur `/examples/*` et `/js/*`). Les modèles sont résolus par le champ `models` de la scène (généré par le script) ou, pour un modèle ajouté dans l’éditeur, par `js/assets/real-models-3d.js` de l’Engine. Pousser une modification de ce fichier sur `main` la publie dans le jeu, sans toucher au dépôt du jeu : tout objet déplacé, ajouté ou supprimé ici apparaît, bouge ou disparaît dans le jeu, collisions comprises. Pour tester une modification sans publier : bouton **◈ Jouer dans WARLIKE ONE** (barre d’outils, à côté de « Tester », visible quand la scène WARLIKE ONE est ouverte). Le jeu s’ouvre dans un nouvel onglet et reçoit la scène de l’éditeur, objets ajoutés compris. Autre voie : **Exporter**, puis dans le jeu Carte (M) → **Importer une scène (.json)**.

Les **WarLike Originals** (habitat martien, entrepôt, station radar, tours de garde, blocs de béton) sont de vrais modèles du catalogue (groupe *Hub / WarLike Originals*), étiquetés `wlo:<id>` pour l’ancienne version three.js.

## Différences avec la version Web de WARLIKE ONE

- Le blaster est équipé dès le départ (`weaponSystem` du joueur) : la caisse valide l’étape mais aucune instruction Blueprint ne permet encore d’activer le combat à la volée.
- Pas d’écran de choix du personnage : le joueur utilise le modèle d’Elias Mavoko, modifiable dans l’Inspector.
- Les barrières sont opaques (pas d’opacité de matériau dans le format de scène).

## Vérifications effectuées

`tests/warlike-one-scene.test.mjs` (catalogue, IDs, format d’import, chaînage des signaux, portail dans le hub, JSON à jour). Export Web du jeu lancé dans Chromium : Play prêt, aucune erreur de page ni ressource manquante, rendu de l’entraînement et du hub vérifié par capture. Le parcours complet manette en main (combat, IA, ouverture des barrières) reste à valider dans un vrai navigateur.


## Un seul jeu : site, éditeur et aperçu joueur (29 novembre 2026)

- **Une définition** : `js/core/warlike-one-game.js`. Le lecteur du site (`play.html?game=warlike-one`) et l’éditeur partent tous deux de cette définition.
- **Éditeur** : Fichier › « Ouvrir WARLIKE ONE (le jeu du site) » ouvre le projet « WARLIKE ONE ». Il est créé une seule fois puis réutilisé : pas de second projet, pas de copie. Le trailer n’est plus proposé dans ce menu ; les projets « WARLIKE ONE — Trailer » déjà créés s’ouvrent toujours comme des projets ordinaires.
- **Même écran titre et même CSS** : l’éditeur affiche le jeu dans le vrai lecteur (`play.html`, celui que le site intègre), auquel il remet le projet ouvert. Game › « Aperçu joueur » fait de même pour n’importe quel projet. L’éditeur cesse de dessiner pendant l’aperçu.

Limites :

- Le projet « WARLIKE ONE » garde les modifications faites dans l’éditeur. S’il a été modifié, l’aperçu montre la version modifiée, alors que le site public montre toujours la définition d’origine (sauf en mode `?engine=live`). Il n’y a pas encore de commande « rétablir le jeu d’origine ».
- Le projet est reconnu par son nom et son type 3D : le renommer en crée un nouveau à la prochaine ouverture.
- « Tester » (Play dans l’éditeur) garde l’habillage de l’éditeur ; l’habillage du site est celui de l’aperçu joueur.
- Vérifié dans Chrome en local : mêmes feuilles de style, mêmes styles calculés de l’écran titre, 273 objets des deux côtés, jeu lancé dans l’aperçu, projet réutilisé. Non vérifié : en production sur warlike-engine.pages.dev (en-têtes CSP réels), Firefox, Edge.
