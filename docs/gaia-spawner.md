# Gaia · Semeurs, biomes et mondes complets (GAIA.04, GAIA.05 ; mondes de GAIA.01, GAIA.03, GAIA.10)

## Utilisation (projet 3D)

- **GameObject › Gaia › Créer un monde complet** : terrain de 240 m avec relief, couleurs, lac si un creux s'y prête, et biome planté. Sept mondes : Vallée boisée, Forêt de sapins, Collines d'automne, Grande prairie, Île tropicale, Désert, Haute montagne. Une seule étape d'Annuler.
- **Semer un biome** : ajoute les semeurs d'un biome sur les terrains déjà présents.
- **Semeur (modèle au choix)** : un semeur circulaire, à régler dans l'Inspector.

## Inspector · Semeur Gaia

- **Modèles** (16 au plus) : recherche dans toute la bibliothèque ; fréquence, hauteur, variation, suivi de la pente, vent, distance d'affichage, couleur du feuillage, collision (aucune, tronc, entière).
- **Zone** : tout le terrain, cercle ou rectangle avec bord progressif. Le centre est la position de l'objet.
- **Règles** : densité, espacement minimum, pente, altitude, type de sol, bosquets (couverture et taille).
- **Laisser libre** : bord des routes, de l'eau, autour des objets.
- **Graine** : mêmes réglages et même graine donnent les mêmes places. Déplacer la zone ne déplace pas ce qui reste dedans.

L'Inspector indique le nombre d'éléments plantés et ce qui en écarte le plus.

## Données (WL-COMPAT-001)

Composant `gaiaSpawner3d`, schéma `warlike.gaia.spawner.v1`. Seules les règles sont enregistrées ; les plantations sont recalculées et suivent le relief, les routes, l'eau et les objets. Un schéma inconnu est conservé sans modification ni affichage. Les scènes sans semeur ne changent pas.

## Rendu, physique, navigation

- Dessin groupé par modèle, matériau et morceau de 32 m, conservé sur la carte graphique. Ce qui est trop loin ou derrière la caméra n'est pas dessiné. 20 000 éléments par semeur au plus.
- En Play, troncs et rochers sont des cylindres Rapier (8 000 par terrain au plus), évités par les NavMeshAgent. Ils sont calculés une fois au lancement, au lieu d'une fois par ordre donné à un agent.

## Limites

- Pas encore : masques peints au pinceau, prefabs, niveaux de détail (LOD), chargement par secteurs, API WarScript et Blueprint.
- La brume de distance par défaut grise les grands paysages ; un monde complet apporte donc son Volume « Atmosphère ». Un terrain créé autrement garde la brume par défaut.
- Certains modèles de la bibliothèque sont livrés sans texture et restent gris (palmiers « Ultimate Stylized Nature »).

## Tests

`tests/gaia-spawner.test.mjs`, `scripts/test-gaia-spawner-browser.mjs` (workflow `gaia-spawner-browser.yml` ; `WARLIKE_GALLERY=1` capture chaque monde).
