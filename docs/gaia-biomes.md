# Gaia · Plusieurs biomes sur un terrain (GAIA.BIOME.01 à 06)

Sélectionner un **Terrain** : l'Inspector affiche « 🌍 Biomes du terrain ».

1. **Ajouter** : un des sept biomes prêts, ou un biome personnalisé vide. Un groupe de semeurs est créé dans la Hierarchy.
2. **🖌 Peindre**, puis glisser dans la vue Scène. Un trait = une étape d'Annuler. Échap termine.
3. **Transition** : largeur en mètres de la zone où deux biomes se mélangent (plantes et sol).
4. **Effacer** rend la zone au terrain de base. **🎲 Autre tirage ici** replante la zone autrement, sans toucher au relief, au sol ni au reste.
5. **Réglages** du biome : nom, couleur sur la carte, sol principal, taches, roche, neige, sable ; accès à ses semeurs (modèles et règles : docs/gaia-spawner.md).

La végétation sans biome s'efface sous un biome peint, sauf si « Aussi dans les biomes peints » est coché.

## Données (WL-COMPAT-001)

`gaiaBiomes3d` sur le terrain, schéma `warlike.gaia.biomes.v1` : liste des biomes (12 au plus), grille de 128 × 128 au plus, transition. Un semeur de biome porte `biome` dans `gaiaSpawner3d`. Une carte illisible est conservée sans modification. Un terrain sans carte ne change pas.

## Calculs

Le sol n'est recoloré que sous le pinceau. Les plantes sont recalculées au relâchement du bouton, pour tous les semeurs du terrain.

## Pas encore

Température et humidité (07), saisons (08), liens avec WarAI (09), certification à grande échelle (10), biomes réutilisables d'un projet à l'autre.

## Tests

`tests/gaia-biome-map.test.mjs`, `scripts/test-gaia-biomes-browser.mjs` (workflow `gaia-biomes-browser.yml`).
