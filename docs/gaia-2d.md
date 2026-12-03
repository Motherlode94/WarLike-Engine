# Gaia 2D — mondes vue de côté et vue de dessus, style peint, végétation, outils de tuiles

Premier lot 2D (après Gaia Nature et Gaia Eau en 3D). Le lot suivant portera l’eau 2D (nage, éclaboussures,
glace selon la température) et le ciel / la météo.

## Monde 2D (onglet TileMap › « ⛰ Monde 2D… »)

- **Vue de côté** (plateforme) : Collines, Montagnes, Plateaux et falaises, Îles et mer.
  - une ligne de sol par colonne : herbe (neige sur les sommets, sable au bord de l’eau), terre, pierre, roche au fond ;
  - mer et lacs jusqu’au niveau de l’eau ; grottes en option ;
  - le sol est solide (collisions de tuiles) : un corps physique s’y pose en Play.
- **Vue de dessus** (RPG, stratégie) : Continent, Île, Archipel, Hautes terres et lacs.
  - la part d’eau suit le réglage quelle que soit la graine ; sable sur les rivages, roche (falaises, solide)
    et neige sur les hauteurs ; rivières qui descendent jusqu’à l’eau ;
- **Température** : à 0 °C ou moins, l’eau gèle (glace) et la neige couvre le sol.
- Sans Tilemap sélectionné, le bouton en crée un. Le monde remplace la couche de base ; Annuler revient en arrière.

## Style nature (tous les Tilemaps, anciens compris)

Case « Style nature » du panneau : tuiles peintes (herbe, terre, pierre, roche, sable, neige, glace, eau,
murs), sans joints entre tuiles.
- Vue de côté : herbe et neige qui débordent sur le bord du sol, bords plus sombres, profondeur plus sombre,
  surface de l’eau qui ondule, fond sombre dans les grottes, **montagnes en parallaxe** derrière la scène.
- Vue de dessus : falaises qui projettent leur ombre au sud, écume animée sur les rivages.
- Sans cette case, un Tilemap est dessiné exactement comme avant (test).

## Végétation et rochers

Arbres, Sapins, Buissons, Fleurs, Herbes hautes, Rochers : « Remplir tout le monde », « Retirer cet élément »,
pinceau et gomme à la souris (rayon en tuiles). Vue de côté : seulement sur un sol à l’air libre, avec un léger
balancement ; vue de dessus : vus d’en haut avec leur ombre, jamais sur l’eau. Les plantes suivent les tuiles
repeintes ensuite.

## Outils de tuiles existants, améliorés

- Plus aucune boîte de dialogue : nom de couche, nom de terrain, raccords, génération d’îles se saisissent
  dans une ligne sous la barre (Entrée / Échap). Le Quartier a ses champs colonnes × lignes et écart dans la
  barre ; un motif capturé est nommé automatiquement.
- **Taille du pinceau** (1 à 9 tuiles de côté).
- **Pipette** : clique une cellule, sa tuile (ou son terrain) devient le pinceau.
- La palette montre l’aperçu peint de chaque tuile intégrée.
- Nouvelles tuiles intégrées : Eau profonde, Sable, Neige, Glace, Roche (falaise, solide).

## Données (WL-COMPAT-001)

| Donnée | Format |
| --- | --- |
| Style | `tilemap2d.look2d` `warlike.tilemap.look.v1` (`view`, `seed`, `parallax`) ; absent = rendu historique |
| Monde | `tilemap2d.world2d` `warlike.tilemap.world.v1` (réglages du générateur) ; les cellules restent `cells` |
| Collisions | `tilemap2d.solidKinds` (vue de côté) ; absent = la règle `solid` de chaque tuile, comme avant |
| Végétation | `tilemap2d.scatter2d` `warlike.tilemap.scatter.v1` : densité par élément + cellules peintes |
| Révision | `tilemap2d.revision`, incrémenté à chaque peinture (cache de la végétation) |

Une végétation illisible (version future) est conservée et non dessinée, avec une erreur explicite.

## Limites

- La végétation est un décor : elle ne bloque pas les personnages.
- L’eau 2D n’a pas encore de nage ni d’éclaboussures (lot suivant).
- Les très grands mondes de dessus (plus de 128 × 128) pèsent plusieurs centaines de Ko dans le projet.

## Tests

- `tests/gaia-2d.test.mjs` : presets déterministes, sauvegarde, ligne de sol, mer, grottes, collisions
  (nouvelles et anciennes), part d’eau, rivières, gel, végétation, données illisibles, rendu historique.
- `scripts/test-gaia-2d-browser.mjs` (workflow `gaia-2d-browser.yml`).
