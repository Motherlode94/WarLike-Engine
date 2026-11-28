# WARLIKE ONE · scène 3D native

La scène du jeu [WARLIKE ONE](https://github.com/Motherlode94/WARLIKE-ONE) reconstruite dans WarLike Engine avec la même disposition et les mêmes objets, sous forme de GameObjects ordinaires et de Blueprint Sequences éditables.

## Ouvrir la scène

- Lien direct : https://warlike-engine.pages.dev/?open=warlike-one
- ou Hub → bouton **◈ WARLIKE ONE** (à côté de « Nouveau projet »)
- ou nouveau projet 3D → **↑ Import JSON** → `examples/warlike-one/warlike-one.scene.json`.

La vue 3D se cadre sur le joueur, au début de l’entraînement. **Tester** lance la partie.

Le constructeur `createWarlikeOneScene` (`js/core/warlike-one-scene.js`) est aussi enregistré dans `loadAuthoredDemo` sous l’identifiant `warlikeone`. Le fichier JSON est régénéré par `node scripts/build-warlike-one-scene.mjs` (`--check` pour vérifier qu’il est à jour).

## Contenu (272 objets)

- **Entraînement** (plateforme suspendue au sud) : balise d’arrivée → caisse du blaster (E) → trois cibles → arène avec abris, deux drones et un marcheur → trousse de soin → gardien de la porte → porte WARLIKE ONE (E) qui téléporte le joueur dans le hub. Quatre barrières d’énergie et une barrière rouge s’ouvrent par signaux (`one:gate1` à `one:gate4`, `one:portal`).
- **Hub** (au nord, 80 × 80 m) : place centrale, fontaine et hologramme qui cite les sagas, bancs, routes, jardins, rambardes, six districts (ENGINE, MODELISER, LIBRARY, HEART NEXUS, STUDIO, BUSINESS) avec tours, bandeaux néon, antennes, entrées interactives, lampadaires, skyline Kenney City Kit.
- **Véhicules** : six voitures garées le long des routes, un bus à l’arrêt sud, quatre voitures « Circulation » (dans WARLIKE ONE elles roulent sur la boucle de routes, freinent et klaxonnent devant le joueur) et la navette de largage de l’entraînement (Quaternius Cars, Public Transport, Kenney Space Kit).
- **Personnages** : les 17 personnages WarLike devant leur district (modèles Quaternius Ultimate Animated Character) et Monsieur Carlin.
- **Découvertes** : cinq fragments, caisses, note de Nalia, plan de WARLIKE ONE, scène de concert SEVEN.

Modèles : Quaternius Cyberpunk Game Kit et Ultimate Animated Character, Kenney Blaster Kit et City Kit Commercial, primitives du catalogue — tous déjà inclus dans l’Engine (CC0).

## Éditer le jeu depuis l’Engine

Comme UEFN pour Fortnite : la scène de l’Engine est le monde du jeu, et le jeu dépend de l’Engine. Au lancement, WARLIKE ONE lit `examples/warlike-one/warlike-one.scene.json` directement sur https://warlike-engine.pages.dev (CORS ouvert par `_headers` sur `/examples/*` et `/js/*`). Les modèles sont résolus par le champ `models` de la scène (généré par le script) ou, pour un modèle ajouté dans l’éditeur, par `js/assets/real-models-3d.js` de l’Engine. Pousser une modification de ce fichier sur `main` la publie dans le jeu, sans toucher au dépôt du jeu : tout objet déplacé, ajouté ou supprimé ici apparaît, bouge ou disparaît dans le jeu, collisions comprises. Pour tester une modification sans publier : bouton **◈ Jouer dans WARLIKE ONE** (barre d’outils, à côté de « Tester », visible quand la scène WARLIKE ONE est ouverte). Le jeu s’ouvre dans un nouvel onglet et reçoit la scène de l’éditeur, objets ajoutés compris. Autre voie : **Exporter**, puis dans le jeu Carte (M) → **Importer une scène (.json)**.

Les **WarLike Originals** (habitat martien, entrepôt, station radar, tours de garde, blocs de béton) ne sont pas encore dans le catalogue de l’Engine : ils sont représentés par des boîtes violettes étiquetées `wlo:<id>` (groupe *Hub / WarLike Originals*). Le jeu y affiche le vrai modèle.

## Différences avec la version Web de WARLIKE ONE

- Le blaster est équipé dès le départ (`weaponSystem` du joueur) : la caisse valide l’étape mais aucune instruction Blueprint ne permet encore d’activer le combat à la volée.
- Les entrées de district affichent l’adresse du site : une Sequence ne peut pas ouvrir de page web.
- Pas d’écran de choix du personnage : le joueur utilise le modèle d’Elias Mavoko, modifiable dans l’Inspector.
- Les barrières sont opaques (pas d’opacité de matériau dans le format de scène).

## Vérifications effectuées

`tests/warlike-one-scene.test.mjs` (catalogue, IDs, format d’import, chaînage des signaux, portail dans le hub, JSON à jour). Export Web du jeu lancé dans Chromium : Play prêt, aucune erreur de page ni ressource manquante, rendu de l’entraînement et du hub vérifié par capture. Le parcours complet manette en main (combat, IA, ouverture des barrières) reste à valider dans un vrai navigateur.
