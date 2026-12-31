# Gaia Nature — relief, couleurs, végétation et rochers

Lot 1 de « monde 3D détaillé » (après lui : eau, ciel et météo, placement, puis amélioration 2D).

## Utilisation

1. Scène 3D : sélectionner le **Terrain** dans Hierarchy. Gaia s’affiche dans l’**Inspector**. Aucun panneau
   de paramètres ne masque la scène. Sur écran compact (1100 px ou moins), ouvrir l’onglet
   **Inspecteur** dans la barre du bas ; pour utiliser le pinceau choisi, revenir à **Scène**.
2. **Terrain** : biome, Collines, Montagnes, Falaises en strates, Vallée (lit de rivière), Plateaux, Île ;
   taille, hauteur max, graine, détail, érosion, strates. « Garder les objets sur le sol » conserve leur
   hauteur relative. Générer remplace le relief ; Annuler revient au relief précédent.
3. **Sculpture** : Monter, Creuser, Lisser, Aplatir. Rayon en mètres, force par passage.
   Sur un terrain au niveau zéro, **Préparer le terrain plat** crée une réserve réglable de 0,5 à 20 m
   (4 m par défaut), sans modifier sa taille ou ses matériaux. Cette action est réservée aux terrains
   plats sans relief, et permet ensuite de creuser. L’option Reposer les objets conserve leur hauteur relative.
   Le pas du heightfield est indiqué sous le titre Gaia : pour 500 m il est voisin de 2 m.
4. **Textures** : peinture manuelle par matériau, couleurs automatiques selon pente/altitude et style nature.
5. **Végétation** : choisir l’élément et la densité ; planter/effacer au pinceau ou remplir/retirer sur tout le terrain.
6. **Eau** : rivière ou lac, avec uniquement les paramètres pertinents. **Routes** : tracé, terrassement,
   quartier et carrefours. Les propriétés détaillées d’une route sélectionnée restent dans son composant Route Gaia.

Le pinceau travaille sur la scène 3D ; Échap, un changement de catégorie, de sélection ou Play désactivent
l’outil actif. L'ouverture de l'Inspector et la navigation entre catégories ne doivent écrire aucune donnée
dans le projet. Le format existant est conservé.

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

- `tests/gaia-inspector-workspace.test.mjs` : catégories contextuelles, montage sans écriture de scène, préparation et creusement.

- `tests/gaia-nature.test.mjs` : presets déterministes, sauvegarde/réouverture, falaises, peinture automatique,
  maillage historique, densité, routes et objets évités, données illisibles conservées, colliders Rapier,
  objets gardés sur le sol.
- `scripts/test-gaia-nature-browser.mjs` (workflow `gaia-nature-browser.yml`) : panneau, Annuler/Rétablir,
  pinceau à la souris, rendu, sauvegarde + rechargement, Play/Stop, jeu exporté.
