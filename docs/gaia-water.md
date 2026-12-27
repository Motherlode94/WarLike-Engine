# Gaia Eau — rivières, cascades, lacs, sous l’eau, température et objets

Lot 2 de « monde 3D détaillé » (après Gaia Nature ; ensuite Ciel et météo, Placement, puis 2D).

## Utilisation (Inspector → Gaia → Eau, Terrain ou eau sélectionné)

- **＋ Rivière** : cliquer sur le terrain de l’amont vers l’aval, puis **Terminer la rivière**.
  - L’eau ne remonte jamais : là où le sol monte, la rivière creuse une gorge.
  - Là où le sol tombe à plus de 40°, elle devient une **cascade** (eau blanche qui tombe).
  - Le lit est creusé dans Gaia (fond en cuvette, berges douces, sable au fond). **Creuser le lit** le refait.
- **＋ Lac** : cliquer dans un creux ; l’eau monte de « Hauteur d’eau (m) » au-dessus du sol cliqué et remplit le
  bassin relié, dans « Étendue max (m) » mètres au plus.
- Rivière ou lac sélectionné : largeur, profondeur, courant, niveau, étendue, **°C** et style
  (Claire, Tropicale, Torrent de montagne, Marais) se modifient dans l’Inspector.
- Chaque création ou réglage est une étape d’Annuler / Rétablir.

## Rendu

- Shader dédié : couleur selon la profondeur réelle, reflet du ciel (Fresnel), reflets du soleil,
  vaguelettes qui suivent le courant, écume sur les berges, dans les rapides et les cascades.
- **Sous l’eau** : quand la caméra passe sous la surface d’une rivière ou d’un lac, brouillard de la couleur
  de l’eau, voile bleu, reflets de lumière ondulants et bords assombris (éditeur, Play, jeu exporté).
- **Température** (°C, 15 par défaut, aussi pour les données plus anciennes) :
  - 0 °C ou moins : **gelé** — glace blanche craquelée, plus de courant, et en Play une surface solide
    (collider Rapier) sur laquelle on marche et où les objets se posent ;
  - de 0 à 4 °C : plaques de glace le long des berges ;
  - à partir de 60 °C : vapeur au-dessus de la surface (trois couches animées).
  Le lot Ciel et météo reliera cette température à celle de la météo.
- **Réaction aux objets** : un objet qui tombe dans l’eau fait des ronds et, en Play, des éclaboussures ;
  un objet qui avance laisse un sillage ; un objet qui flotte fait de petits ronds. Pas sur la glace.

## Play

- **Nager** : un personnage (joueur, Character Controller, Contrôleur 3D) avec l’eau au-dessus des hanches
  avance à 55 % de sa vitesse, flotte la tête hors de l’eau et peut sauter pour sortir.
- **Flotter** : un Rigidbody (moteur simple et Rapier) reçoit une poussée pour sa part immergée et le frein de
  l’eau ; il flotte à environ 60 % sous l’eau. `rigidbody3d.buoyancy` (1,7 par défaut, 0 = coule).

## Données (WL-COMPAT-001)

| Donnée | Format |
| --- | --- |
| Rivière | entité `type:'water'`, `gaiaRiver3d` `warlike.water.river.v1` : points (m), largeur, profondeur, courant, style, température |
| Lac | entité `type:'water'`, `gaiaLake3d` `warlike.water.lake.v1` : point, niveau, étendue, style, température |

- `temperature` est facultatif : absent = 15 °C.
- L’emprise x/y/w/h de l’entité sert à la sélection ; les points et le niveau font foi.
- Le relief creusé est enregistré dans le heightfield Gaia existant (schéma inchangé).
- Les terrains générés gardent maintenant 4 m sous le point le plus bas pour pouvoir y creuser un lit.
- Des données d’eau illisibles (version future) sont conservées, non dessinées, avec un avertissement.
- Import de fichier de scène : le type `water` est accepté et conservé tel quel.
- Les plans d’eau stylisés existants (`water3d`) ne changent pas.

## Limites connues

- Pas encore de déplacement à la souris des points d’une rivière existante (on la retrace, ou on Annule).
- Pas de réfraction (l’image sous la surface n’est pas déformée) ni de reflets d’objets.
- Les éclaboussures sont les particules FX existantes (Play seulement) ; les ronds sont dessinés aussi en édition.
- La nage s’applique aux personnages déplacés par le moteur ; un script qui place l’objet lui-même la contourne.

## Tests

- `tests/gaia-water.test.mjs` (14) : données, niveau qui ne remonte jamais et recreusage sans effet, lit et sable,
  cascade sur une falaise, eau visible sur un sol au fond, lac relié sous le niveau, végétation exclue,
  température, requête d’eau, nage, fichiers de scène, glace Rapier, ronds et sillage, flottaison (simple et Rapier).
- `scripts/test-gaia-water-browser.mjs` (workflow `gaia-water-browser.yml`) : rivière tracée à la souris,
  Annuler/Rétablir, lac, niveau, sous l’eau, vapeur, gel, ronds d’une caisse, sauvegarde + rechargement,
  Play (caisse posée sur la glace), Stop, jeu exporté.
