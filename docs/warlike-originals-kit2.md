# WarLike Originals · Kit 2

125 modèles originaux WarLike, sous licence **CC0** (domaine public), en dix thèmes :

| Thème | Modèles |
|---|---|
| Nature | sapin, chêne, buisson, rocher, tronc couché, feu de camp, tente, caisse en bois |
| Militaire | sacs de sable, barrière béton, tour de guet, caisse de munitions, barbelés, bunker, mât de drapeau, fût de carburant, radio, camion de transport bâché, 4x4 de patrouille, lance-roquettes, camion-citerne, automitrailleuse, hélicoptère d'attaque, avion de chasse, patrouilleur |
| Ville moderne | maison de ville, lampadaire, banc, poubelle, borne incendie, cône, abribus, petite voiture, taxi, voiture de police, ambulance, camion de pompiers, SUV, camion fourgon, benne à ordures, vélo, scooter, bateau à moteur |
| Médiéval | mur de pierre, tour de château, puits, charrette, tonneau, étal de marché, torche, chaumière |
| Survie | abri en appentis, établi, four en pierre, récupérateur d'eau, pile de bûches, ressource pierre, buisson à baies, arbre mort, champignons, couchage, souche et hache, ponton de pêche, palissade (longueur réglable), quad, pick-up rouillé, barque, radeau |
| RPG | coffre au trésor, taverne, forge, enclume, râtelier d'armes, cristal magique, pierre runique, bibliothèque, table d'alchimie, trône, pont de pierre (portée/largeur), bannière |
| Aventure | ruines de temple, pilier brisé, entrée de grotte, pont de corde, idole, tas de trésor, porte antique, panneau d'avertissement, squelette, camp d'explorateur, cascade |
| Action | mur de couverture, baril explosif, tremplin, caisse métal, échelle, plateforme, piège à pics, tourelle, station de soin, drapeau de checkpoint, échafaudage, jeep de reconnaissance, hélicoptère, moto, voiture de sport |
| Stratégie (RTS) | centre de commandement, caserne, dépôt de ressources, champ, mine d'or, tour de défense, mur, porte fortifiée, char de combat, collecteur, blindé de transport, canon d'artillerie, drapeau de ralliement |
| Simulation | tracteur, bus, camionnette de livraison, chariot élévateur, pelleteuse, camion toupie |

Chaque modèle existe en trois formes :
- **3D** : un GLB à sa taille réelle (64 px = 1 m), dans Project › WarLike · Kit 2 · 3D ;
- **2D** : un sprite vu de face , les véhicules de profil, tournés vers la droite (WarLike · Kit 2 · 2D) ;
- **2.5D** : un sprite isométrique à 45°/30° (WarLike · Kit 2 · 2.5D isométrique).

Les sprites gardent eux aussi la taille réelle du modèle : un cône fait 0,7 m, une maison 8 m.

## Véhicules

Les 38 véhicules ont de vraies roues avec moyeux, des vitres, des phares et des feux arrière. Le char a des chenilles et des galets, l'hélicoptère un rotor et des patins. Leur avant est vers +Z ; en 2D, ils sont vus de profil, tournés vers la droite. Ce sont des modèles statiques.

Les tailles sont réelles, cohérentes avec les personnages de 1,83 m :

| Véhicule | Longueur | Largeur | Hauteur |
|---|---|---|---|
| Char (canon compris) | 9,3 m | 3,6 m | 2,45 m au toit de tourelle |
| Blindé de transport | 6,8 m | 3 m | 2,7 m à la tourelle |
| Hélicoptère | 13 m | rotor de 12 m | 3,8 m |
| Bus | 11 m | 2,7 m | 3,35 m |
| Camionnette | 5,8 m | 2,1 m | 2,3 m |
| Petite voiture | 4 m | 1,8 m | 1,4 m |
| Moto | 2,1 m | 0,7 m | 1,05 m |
| Avion de chasse | 14,7 m | 10 m d'envergure | 5 m à la dérive |
| Hélicoptère d'attaque | 16,6 m rotor compris | rotor de 14,6 m | 3,4 m |
| Camion de transport | 7,5 m | 2,7 m | 2,9 m |
| Camion de pompiers | 8,8 m | 2,7 m | 2,95 m |
| Taxi | 4,7 m | 2 m | 1,5 m (1,7 m avec l'enseigne) |
| Vélo | 1,7 m | 0,55 m | 1,05 m |

`tests/warlike-originals-kit2.test.mjs` vérifie ces dimensions.

Les personnages riggés et animés sont un kit à part : WarLike Originals · Personnages (`docs/warlike-characters.md`).

## Modifier un modèle

Les modèles viennent de **recettes procédurales** (`assets/procedural/warlike/*.json`, voir [procedural-models.md](procedural-models.md)). Dans l'éditeur, un modèle posé se rouvre dans **Modèle procédural 3D** : hauteur d'un arbre, étages d'une maison, longueur d'un mur…

## Régénérer

Les recettes sont dans `scripts/assets/warlike-originals-recipes.mjs`. Pour régénérer, lancer dans l'ordre :

```sh
node scripts/assets/build-warlike-originals.mjs        # GLB + recettes + catalogue 3D
python3 scripts/assets/render-warlike-sprites.py        # sprites 2D / 2.5D + vignettes (sans navigateur)
python3 scripts/assets/build-thumbnail-atlases.py       # vignettes regroupées (limite de fichiers Pages)
node scripts/assets/build-warlike-originals.mjs        # catalogues 2D et vignettes
```

`tests/warlike-originals-kit2.test.mjs` vérifie que tout est à jour :
- chaque GLB se charge, avec des matériaux non métalliques, et garde sa recette ;
- les tailles sont réelles ;
- chaque sprite existe et figure dans le catalogue 2D.
