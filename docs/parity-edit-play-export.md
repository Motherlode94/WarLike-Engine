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

## Écarts et défauts relevés

Deux constats de la première version de ce relevé étaient faux ; ils sont rectifiés ci-dessous après vérification à l'écran.

| # | Constat | État |
|---|---|---|
| 1 | Le jeu 3D exporté affichait l'étiquette de mise au point « 3D PLAY · Physique : Rapier ». | **Corrigé** (EXPORT.STATUS.01) : dans un jeu exporté, seule une éventuelle phrase affichée par le jeu lui-même reste, sans préfixe. L'éditeur garde son étiquette. |
| 2 | Un jeu 2D d'une caisse et d'une caméra s'exporte en **2 829 fichiers, 43,7 Mo**. Le filtre d'export écarte déjà les GLB, textures et aperçus non utilisés ; ce qui reste, ce sont les sprites et métadonnées de toutes les collections WarLike (`assets/free/warlike/*`, 26,5 Mo), `assets/procedural` (3,5 Mo) et les deux moteurs physiques (Rapier 2D 3,4 Mo, 3D 4,4 Mo) quel que soit le mode. | **Non corrigé** : n'embarquer que les sprites référencés (comme `gameRuntimeSprites2d` le fait déjà pour les sprites intégrés) touche au contenu des jeux exportés et demande son propre lot, avec un test d'export d'un jeu qui instancie un sprite de collection par script. |
| 3 | ~~Quand Play est refusé, le bouton Tester ne fait rien de visible.~~ **Faux** : l'onglet Console s'ouvre et affiche le refus. Le vrai défaut était le message, « Scène invalide : vérifie les identifiants et les dimensions », qui ne disait ni quel objet ni pourquoi. | **Corrigé** (PLAY.REFUSAL.01) : « « A » et « B » ont le même identifiant (1)… », « « Plat » a une taille nulle ou négative (10 × 0) », etc., avec le lien vers l'objet dans la Console. |
| 4 | « Build · Exporter le jeu Web » (Fichier, Ctrl+B) ouvre Blueprint Studio ; le bouton « ↓ Exporter le jeu Web » y était sous la ligne de flottaison d'une fenêtre de 900 px (y = 1045). | **Corrigé** (EXPORT.REACH.01) : à l'ouverture par Build, le bouton est amené dans la vue (y = 759) et reçoit le focus. L'export fonctionne : ZIP en 15 s, `index.html` présent. |
| 5 | Le bouton « Importer » du panneau Project ouvrait 700 px de contenu dans un panneau qui en montre 170 **et ne défilait pas** : en 2D, le champ « Importer mes sprites PNG » (y = 1366) était inatteignable sans agrandir le dock. ~~Importer un PNG n'affiche aucun message~~ : **faux**, le message « 1 sprite(s) ajouté(s) et intégré(s) au projet » existe, il était hors de vue avec le champ. | **Corrigé** (IMPORT.REACH.01) : le panneau défile tant que l'import est ouvert, et « Importer » amène dans la vue le premier champ utile du mode (modèle GLB en 3D, sprites PNG en 2D). |
| 6 | ~~Le menu GameObject propose les primitives 3D dans un projet 2D et répond par une fenêtre `alert`.~~ **Faux** : dans le menu, Cube, Sphère, etc. sont grisés avec la mention « Projet 3D » et ne se cliquent pas. Les `alert` du code ne concernent que d'autres chemins de création. | Rien à corriger |

Parcours 2D joué à la souris sans défaut : créer un sprite par le menu, le sélectionner au clic, le déplacer (120 px à l'écran = 120 unités), annuler, Tester sans caméra puis ajouter la caméra par le bouton, Tester, Arrêter.

## Pas encore couvert
La scène de la sonde est volontairement minimale. Restent à mettre dans la même comparaison : modèles GLB et Animator, matériaux et lumières (ombres, HDRI), audio, interface (Canvas), Tilemap et lumières 2D, particules, Gaia, scènes additives, sauvegarde de progression, entrées clavier/manette, plusieurs caméras, Blueprint / WarNode, scripts JavaScript, et un vrai GPU (la mesure d'image est faite en rendu logiciel). La pause, la reprise et le Stop sont couverts par CERT.06.
