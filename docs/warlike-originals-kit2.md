# WarLike Originals · Kit 2

93 modèles originaux WarLike, sous licence **CC0** (domaine public), en quatre thèmes :

| Thème | Modèles |
|---|---|
| Nature | sapin, chêne, buisson, rocher, tronc couché, feu de camp, tente, caisse en bois |
| Militaire | sacs de sable, barrière béton, tour de guet, caisse de munitions, barbelés, bunker, mât de drapeau, fût de carburant, radio |
| Ville moderne | maison de ville, lampadaire, banc, poubelle, borne incendie, cône, abribus, petite voiture |
| Médiéval | mur de pierre, tour de château, puits, charrette, tonneau, étal de marché, torche, chaumière |
| Survie | abri en appentis, établi, four en pierre, récupérateur d'eau, pile de bûches, ressource pierre, buisson à baies, arbre mort, champignons, couchage, souche et hache, ponton de pêche, palissade (longueur réglable) |
| RPG | coffre au trésor, taverne, forge, enclume, râtelier d'armes, cristal magique, pierre runique, bibliothèque, table d'alchimie, trône, pont de pierre (portée/largeur), bannière |
| Aventure | ruines de temple, pilier brisé, entrée de grotte, pont de corde, idole, tas de trésor, porte antique, panneau d'avertissement, squelette, camp d'explorateur, cascade |
| Action | mur de couverture, baril explosif, tremplin, caisse métal, échelle, plateforme, piège à pics, tourelle, station de soin, drapeau de checkpoint, échafaudage |
| Stratégie (RTS) | centre de commandement, caserne, dépôt de ressources, champ, mine d'or, tour de défense, mur, porte fortifiée, char, camion collecteur, ouvrier, soldat, drapeau de ralliement |

Chaque modèle existe en trois formes :
- **3D** : un GLB à sa taille réelle (64 px = 1 m), dans Project › WarLike · Kit 2 · 3D ;
- **2D** : un sprite vu de face, ou de côté pour les véhicules (WarLike · Kit 2 · 2D) ;
- **2.5D** : un sprite isométrique à 45°/30° (WarLike · Kit 2 · 2.5D isométrique).

Les sprites gardent eux aussi la taille réelle du modèle : un cône fait 0,7 m, une maison 8 m.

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
