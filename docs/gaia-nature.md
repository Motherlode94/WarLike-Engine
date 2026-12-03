# Gaia Nature — relief, couleurs, végétation et rochers

Lot 1 de « monde 3D détaillé » (après lui : eau, ciel et météo, placement, puis amélioration 2D).

## Utilisation

1. Scène 3D, sélectionner le **Terrain**. La barre Gaia apparaît en bas de la vue Scène.
2. **⛰ Nature…** ouvre le panneau :
   - **Relief** : Collines, Montagnes, Falaises en strates, Vallée (lit de rivière), Plateaux, Île.
     Taille (m), Hauteur max (m), Graine, Détail, Érosion (gouttes d’eau + éboulis), Strates.
     « Garder les objets sur le sol » : la caméra, le joueur et les objets posés gardent leur hauteur
     au-dessus du sol au lieu d’être enterrés dans une montagne.
   - **Couleurs selon pente et altitude** : herbe, terre, roche au-delà d’un angle, sable sous une hauteur,
     neige au sommet (cochée par défaut pour Montagnes et Vallée).
   - **Style** : ombrage lisse, variation des couleurs, strates colorées des falaises.
   - **Végétation et rochers** : Herbe, Buissons, Arbres, Sapins, Rochers ; « Remplir tout le terrain » ou
     « Retirer cet élément ».
3. Pinceau : outil Gaia **Végétation** / **Effacer végétation**, avec Rayon et la densité du panneau.
   Le pinceau suit la surface sculptée sous le curseur (aussi pour Monter, Creuser, Lisser…).

Chaque action est une étape d’Annuler / Rétablir.

## Données (WL-COMPAT-001)

| Donnée | Où | Format |
| --- | --- | --- |
| Relief | `terrainHeightfield` | schéma existant `warlike.terrain.heightfield.v1`, inchangé. La couche `snow` s’ajoute aux couches peintes. |
| Style | `terrainNature3d` | `warlike.terrain.nature.v1` (`smooth`, `variation`, `strata`, `strataHeight`, `seed`). Absent → rendu historique identique. |
| Végétation | `terrainScatter3d` | `warlike.terrain.scatter.v1` : par élément, une grille de densité `0`–`9` (128 × 128 au plus). |

- Les instances ne sont pas enregistrées : elles sont recalculées à partir de la graine, de la densité et du
  relief. Elles suivent donc toute sculpture ultérieure et le projet reste léger.
- Rien ne pousse sur les routes Gaia (avec trottoir et marge) ni dans l’emprise des objets de la scène.
- Des données de végétation illisibles (version future, fichier abîmé) sont **conservées telles quelles** ;
  le pinceau affiche une erreur au lieu de les remplacer.
- Les anciens terrains sans `terrainNature3d` gardent exactement leur maillage (test).

## Rendu et Play

- Instancing GPU par morceaux de 32 m, données gardées sur le GPU entre les images ; distance d’affichage par
  élément (herbe 75 m, arbres 800 m). L’herbe ne projette pas d’ombre, les arbres et rochers oui.
- Vent : l’herbe, les buissons et les cimes ondulent (shader, `view3d.windStrength`).
- Play (Rapier) : chaque tronc d’arbre, de sapin et chaque rocher est un collider cylindre attaché au corps du
  terrain (8 000 au plus). L’herbe et les buissons ne bloquent pas.
- Le jeu exporté recalcule les mêmes instances.

## Limites connues

- Éléments procéduraux intégrés seulement ; pas encore de prefab ou de modèle GLB de la Library comme arbre.
- Collisions de végétation avec Rapier uniquement (pas avec le repli de collision simple).
- La brume de distance actuelle (réglage « Brume 3D ») est faite pour de petites scènes et grise les grands
  paysages : elle sera revue dans le lot Ciel et météo.
- Grands terrains : 257 échantillons par côté au plus (2 m de détail jusqu’à 500 m).

## Tests

- `tests/gaia-nature.test.mjs` : presets déterministes, sauvegarde/réouverture, falaises, peinture automatique,
  maillage historique, densité, routes et objets évités, données illisibles conservées, colliders Rapier,
  objets gardés sur le sol.
- `scripts/test-gaia-nature-browser.mjs` (workflow `gaia-nature-browser.yml`) : panneau, Annuler/Rétablir,
  pinceau à la souris, rendu, sauvegarde + rechargement, Play/Stop, jeu exporté.
