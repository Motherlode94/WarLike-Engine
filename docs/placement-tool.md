# Pinceau d'objets (placement)

Outil de la vue Scène pour placer des assets ou des prefabs en 2D, en 2.5D (cartes isométriques) et en 3D. Il est inspiré du placement de prefabs dans la Scene View de Unity et du GridMap / des tuiles de scène de Godot.

C'est un outil d'édition, pas du gameplay : chaque objet posé est un GameObject ordinaire, enregistré avec la scène comme les autres.

## Utilisation

1. Clique sur **Pinceau** dans l'en-tête de la vue Scène.
2. Choisis la source :
   - clique un asset ou un prefab dans la fenêtre **Project** (le pinceau le prend tout de suite) ;
   - ou utilise le bouton **Sélection du Project** ;
   - ou la liste **Prefab du projet…**.
3. Dans la Scène :

| Geste | Effet |
|---|---|
| Clic | Place une copie sous le curseur (aperçu fantôme en 3D, cadre vert ou rouge en 2D). |
| Glisser | Peint des copies le long du tracé, espacées de « Espacement » (0 = une copie par clic). |
| Maj + clic ou glisser | Efface les copies **de la même source** sous le curseur, dans le « Rayon d'effacement ». |
| `[` `]` | Tourne la copie du « Pas de rotation ». |
| Échap | Quitte le pinceau. |
| Alt + glisser, clic droit, molette | Naviguent dans la vue, comme d'habitude. |

Un tracé (clic ou glissé) correspond à une seule étape d'annulation : Ctrl+Z l'annule entièrement, Ctrl+Y le rétablit.

## Réglages

Ces réglages sont des préférences d'interface, un jeu par espace 2D et 3D. Ils ne sont pas enregistrés dans le projet.

| Réglage | Rôle |
|---|---|
| Grille | Pas de la grille : en mètres en 3D (X et Z), en unités de scène en 2D (le pied de l'objet). 0 = libre. |
| Sur les losanges iso | 2.5D : le pied de l'objet se pose au centre du losange sous le curseur (prioritaire sur la grille). |
| Pas de rotation, Rotation aléatoire | Rotation par pas ; aléatoire = un multiple du pas. En 2D, une rotation aléatoire retourne le sprite (Flip X). |
| Taille min / max | Échelle uniforme tirée entre les deux. |
| Ne pas chevaucher | Refuse une copie qui recouvrirait un objet (voir ci-dessous). |
| Aligner sur la pente | 3D : l'objet suit la normale de la surface. |
| Ranger dans un groupe | Range les copies sous un GameObject vide « Placement · nom de la source ». |

Le hasard est reproductible : il dépend d'un compteur et non de l'heure, ce qui permet de rejouer les tests.

## Ce qui bloque un placement

Une copie est refusée quand son emprise recouvre celle d'un objet :
- en 3D : rectangle au sol tourné, et hauteurs qui se chevauchent (on peut donc poser un objet sur un autre) ;
- en 2D : rectangles ;
- en 2.5D : même losange.

Des bords qui se touchent seulement ne comptent pas : on peut aligner des bâtiments côte à côte sur la grille.

Ne bloquent jamais :
- le sol : TileMaps, terrains, routes et carrefours, rivières et lacs, eau 2D ;
- les caméras, lumières, sources audio, éléments d'UI, Sky, Weather, Volume ;
- les objets invisibles ou inactifs ;
- les objets marqués `placementIgnore: true`.

En 3D, le pinceau vise la surface sous les copies de sa propre source : cliquer sur une copie déjà posée vise le sol en dessous, et la nouvelle copie est donc refusée au lieu d'être empilée.

## Pour les scripts

Les mêmes règles sont disponibles en jeu, par exemple pour un jeu de construction. Le moteur ne fournit aucune règle de jeu : le script décide quoi placer et quand.

**WarScript (axes Unity)**

| Appel | Rôle |
|---|---|
| `Placement.Snap(Vector3 position, float grille)` | En 3D, arrondit X et Z. En 2D, donne le centre du losange isométrique sous le point, sinon arrondit à la grille. |
| `Placement.CanPlace(GameObject modèle, Vector3 position [, float rotationY])` | Vrai si une copie du modèle à cette position (même convention que `transform.position`) ne chevauche rien. |
| `Placement.BlockedBy(modèle, position [, rotationY])` | Renvoie l'objet qui gêne, ou `null`. |

La copie elle-même se crée avec `Instantiate`.

**Blueprint / WarNode**

- **Placement · Aligner un point** (point, grille).
- **Placement · Place libre pour une copie de l'objet** (objet, point, rotation).

Le point est en mètres en 3D (centre au sol, Y = bas de l'objet) et en unités de scène en 2D (pied de l'objet).

Module : `js/core/placement.js` (fonctions pures). Interface : `js/ui/placement-tool.js`.

## Validation

`scripts/test-placement-tool-browser.mjs`, dans un vrai navigateur, vérifie pour chaque mode :
- **3D** : création depuis Project, réglages, grille de 1 m, place occupée refusée, tracé peint sans chevauchement, Ctrl+Z / Ctrl+Y, Maj + clic, Inspector, Play/Stop, sauvegarde et réouverture, export Web ;
- **2.5D** : pied au centre des losanges, losange occupé refusé ;
- **2D** : grille de 32 px.

Tests unitaires : `tests/placement.test.mjs`.

## Limites connues

- Les prefabs sont posés sans rotation ni échelle aléatoires (seule la position varie). Leur aperçu en 3D n'est pas affiché : le panneau indique seulement si la place est occupée.
- En 3D, un modèle GLB doit être chargé avant le premier placement. Le survol de la Scène le charge, et le panneau affiche « Chargement du modèle… » en attendant.
