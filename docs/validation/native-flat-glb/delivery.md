# Support natif des GLB plats

Branche : `fix/native-flat-glb-surfaces-20261211`. Base de validation : `28a0eb26ad40e04a7516b86c6652db66be81256d` (main, hiérarchie Transform et modifications Animator conservées).

## Comportement

Le parseur conservait auparavant un epsilon de normalisation sur les axes plats. Il conserve maintenant leur dimension nulle réelle. Le rendu, la sélection par triangles, le support de placement, les sockets et les conversions d’animation ignorent cet axe pour le calcul d’échelle. Une déformation animée hors du plan utilise un facteur fini au lieu d’amplifier le mouvement par 1/epsilon. Aucun sommet ni modèle ne reçoit d’épaisseur artificielle.

Les dimensions positives des modèles volumétriques conservent leur normalisation historique. La boîte d’interaction de l’éditeur reste utilisable pour sélectionner/manipuler un plan. Les surfaces sont toujours dessinées à partir de leurs triangles. Les Mesh Colliders plans utilisent les mêmes dimensions et le même centre de rendu, y compris avec rotations XYZ et dimensions d’interaction très petites. Ils restent optionnels. La calibration peut utiliser un axe non nul sans ajouter de collider ; elle refuse explicitement la création automatique d’une boîte sans volume.

Les positions non finies et les modèles sans aucun triangle exploitable sont rejetés, notamment les points, lignes, indices répétés et transformations totalement écrasées. Les normales nulles récupèrent la normale géométrique lorsque possible. Les calculs de taille et les conversions inverses contrôlent les valeurs non finies et les facteurs nuls.

## Tests exécutés le 11 décembre 2026

- Types : réussite des deux configurations TypeScript.
- Tests ciblés sur cette base : **48/48**, incluant les plans sur les trois axes, neuf orientations XYZ, sélection par triangles, calibration, animation plane, transformations modèle/monde, physique Rapier et hiérarchie Transform. Les rayons Rapier frappent chaque plan depuis ses deux côtés à la distance attendue, sans épaisseur ajoutée.
- Comparaison directe ancien/nouveau parseur sur **4 716 GLB** : sommets et nombre de triangles identiques pour tous ; normalisation identique pour les **4 653 volumétriques**. Les **63 plans** conservent des sommets exactement nuls sur leurs axes plats. Rapport JSON joint.
- Chromium réel avec SwiftShader : **6 contrôles réussis**, aucune erreur. Import par le champ GLB de trois plans X/Y/Z et d’un modèle volumétrique témoin ; sélection réelle à la souris et translation par gizmo pour chaque plan, puis Undo ; textures PBR et UV conservés ; Scene View, Play/Stop, sauvegarde IndexedDB/réouverture et export ZIP réellement exécuté hors ligne. Écart RGB mesuré : **0/255** entre Play, projet rouvert et lecteur exporté, pour les échantillons de pixels comparés.
- Suite complète : **2 501/2 505**. Quatre échecs locaux de régénération artistique : personnages, créatures, militaire et Kit 2. Ils ont déjà été reproduits sur la base inchangée `0fb248c` (sortie jointe). Leurs recettes, catalogues et ressources concernées sont inchangés entre cette base et la base actuelle. Les ajouts `realistic-assets` de main sont indépendants. Aucun de ces fichiers artistiques n’est modifié ici.

## Limites

Les captures représentent des instruments de validation, pas une famille artistique livrée. L’animation hors du plan est vérifiée par tests Node ; les quatre modèles du parcours navigateur sont statiques. Les Mesh Colliders statiques non convexes sont vérifiés dans Rapier ; un plan ne fournit pas de volume pour un hull convexe et ce cas garde son erreur explicite. Aucun Box Collider n’est ajouté pour le contourner. Les tests ne certifient pas tous les navigateurs, appareils ou projets historiques.

Aucun changement des workflows CI, de Cloudflare/R2, des ressources TERR ou du format durable des projets. Le bundle généré est exclu du commit.

![Scene View — plans et témoin volumétrique](scene-view.png)

![Play — rendu réel](editor-play.png)

![Export Web — lecteur hors ligne](exported-player.png)
