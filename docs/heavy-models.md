# Modèles lourds

33 modèles du pack WarLike Realistic Assets avaient environ 500 000 triangles et des textures de 4096 px : quelques-uns suffisaient à faire planter le navigateur. La bibliothèque utilise maintenant une copie allégée (`realistic-assets/optimized/`, 20 000 à 37 000 triangles, textures de 2048 px au plus). L’original reste à l’adresse `sourceUrl`. Identifiants, tailles de placement, squelettes et animations sont inchangés : les scènes existantes n’ont rien à faire.

Côté moteur, pour tous les modèles, y compris importés :

- un GLB de plus de 6 Mo est décodé seul, pas trois à la fois ;
- le décodeur écrit directement dans des tableaux typés ;
- une texture de plus de 2048 px est réduite au chargement.

Ajouter un modèle lourd : `node scripts/optimize-heavy-models.mjs source.glb copie.glb 30000`. `tests/heavy-models.test.mjs` refuse un modèle du pack au-dessus de 60 000 triangles.

Le moteur ne réduit pas les triangles d’un modèle importé : 500 000 triangles s’affichent, mais restent lents.
