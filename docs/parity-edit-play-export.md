# PARITY.01 — Édition, Play et export : premier relevé (23 décembre 2026)

Lot 06 de la feuille de route de certification (« Parité Editor / Play / Export », P0). Ce document est un **premier relevé sur une scène simple**, pas une certification : la liste « Pas encore couvert » dit ce qu'il reste.

## Méthode
`scripts/parity-edit-play-export-browser.mjs` (workflow `parity-edit-play-export-browser.yml`) construit la même scène en 2D et en 3D avec des pièces du moteur seulement — un sol fixe, une caisse à Rigidbody qui tombe et s'immobilise, un objet déplacé par un WarScript pendant exactement deux secondes de temps de jeu, une caméra — puis la mesure dans quatre états :

| État | Ce que c'est |
|---|---|
| Édition | la scène telle que l'éditeur la tient |
| Play | après Play dans l'éditeur, une fois tout immobile |
| Stop | après Stop |
| Export | le vrai paquet ZIP (`exportGamePackage`), servi seul, sans accès à l'éditeur, au même moment |

Une fois la scène au repos rien ne dépend de l'horloge : Play et l'export se comparent nombre pour nombre et image pour image (même taille de fenêtre, réduction à 96 × 54).

## Résultats (Chromium, rendu logiciel)

| Comparaison | 3D | 2D |
|---|---|---|
| Stop rend exactement la scène d'édition | identique | identique |
| Objets présents, composants, positions au repos (± 0,05) — Play / export | identiques | identiques |
| Chute de la caisse | −3 dans les deux | +272,008 dans les deux |
| Avance de l'objet scripté | 192 dans les deux | 192 dans les deux |
| Le WarScript tourne | oui / oui | oui / oui |
| Erreurs de script ou JavaScript | aucune | aucune |
| L'export demande quelque chose à l'extérieur, ou il lui manque un fichier | non | non |
| Image Play / export, écart moyen sur 255 | 0,52 | 0,09 **après correction** (16,64 avant) |

## Écart trouvé et corrigé : le fond d'un jeu 2D
Une caméra 2D en mode de fond par défaut (`legacy`) ne dessine rien : on voit la couleur placée derrière le canvas. Dans un jeu exporté c'est `#121923` ; dans l'éditeur, la variable de palette `--warlike-palette-scene` en faisait le gris de l'éditeur. L'auteur voyait donc en Play un jeu gris que les joueurs voyaient bleu nuit.

Correction (`css/style.css`, une règle) : pendant Play, le canvas a la couleur du jeu, quel que soit le thème de l'éditeur. Les jeux exportés ne changent pas ; en édition l'éditeur garde son fond.

## Écarts et défauts relevés, non corrigés ici

| # | Constat | Où |
|---|---|---|
| 1 | Le jeu 3D exporté affiche en bas à gauche l'étiquette de mise au point « 3D PLAY · Physique : Rapier », comme l'éditeur. | Export |
| 2 | Un jeu 2D d'une caisse et d'une caméra s'exporte en **2 829 fichiers, 43,7 Mo** : 26,5 Mo de `assets/free` (toute la bibliothèque gratuite, inutilisée), 3,5 Mo d'`assets/procedural`, et les deux moteurs physiques (Rapier 2D 3,4 Mo et 3D 4,4 Mo) quel que soit le mode. | Export |
| 3 | Quand Play est refusé (« Scène invalide : vérifie les identifiants et les dimensions »), le bouton Tester ne fait rien de visible : le message n'est écrit que dans l'onglet Console. Rencontré avec deux objets de même identifiant. | Éditeur |
| 4 | « Build · Exporter le jeu Web » (Fichier, Ctrl+B) ouvre Blueprint Studio ; le bouton « ↓ Exporter le jeu Web » y est sous la ligne de flottaison d'une fenêtre de 900 px (y = 1045). L'export lui-même fonctionne : ZIP en 15 s, `index.html` présent. | Éditeur |
| 5 | Le bouton « Importer » du panneau Project ouvre un navigateur de ressources dont les champs de fichier sont hors de la zone visible du panneau (706 px de contenu dans un panneau de 205 px). Importer un PNG ajoute directement un objet dans la scène, sans message, et son nom n'apparaît pas dans Project. | Éditeur |
| 6 | Le menu GameObject propose les primitives 3D (Cube, Sphère…) dans un projet 2D ; d'après le code elles répondent par une fenêtre `alert` « Active la vue 3D… ». Non rejoué à la souris. | Éditeur |

Parcours 2D joué à la souris sans défaut : créer un sprite par le menu, le sélectionner au clic, le déplacer (120 px à l'écran = 120 unités), annuler, Tester sans caméra puis ajouter la caméra par le bouton, Tester, Arrêter.

## Pas encore couvert
La scène de la sonde est volontairement minimale. Restent à mettre dans la même comparaison : modèles GLB et Animator, matériaux et lumières (ombres, HDRI), audio, interface (Canvas), Tilemap et lumières 2D, particules, Gaia, scènes additives, sauvegarde de progression, entrées clavier/manette, plusieurs caméras, Blueprint / WarNode, scripts JavaScript, et un vrai GPU (la mesure d'image est faite en rendu logiciel). La pause, la reprise et le Stop sont couverts par CERT.06.
