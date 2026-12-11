# Suivi de revue #721 — rotations du Mesh Collider plat

La correction entre le centre physique et le centre de rendu était initialement intégrée aux sommets du collider. Sa direction locale devenait périmée après une rotation pendant Play. Elle est désormais portée par une translation locale du collider, recalculée lors de la synchronisation Rapier et avant les requêtes physiques immédiates. Les triangles restent inchangés et le collider n’est pas reconstruit. Les autres colliders d’un même objet conservent leur centre configuré.

Un test de régression crée le collider incliné à 90°, puis le tourne vers zéro et plusieurs orientations XYZ, pour les trois axes plats. Il vérifie les rayons, distances et points de contact dans la même scène Rapier, avec et sans synchronisation explicite. Un autre test vérifie les normales d’un plan transformé par un nœud GLB dont une échelle est nulle : la normale géométrique transformée remplace l’inverse-transposée indéfinie.

Résultats : **54/54 tests ciblés**, **205/205 tests physiques/GLB**, types réussis. Comparaison des **4 716 GLB** refaite : sommets et triangles identiques, normalisation des volumétriques inchangée.

Le navigateur exécute maintenant **7 contrôles**. Le vrai Rapier WASM teste aussi les rotations pendant Play et dans le lecteur Web exporté, pour les trois axes, avec synchronisation et requêtes immédiates. Tous ces parcours passent, sans erreur de page ni erreur de matériaux. Les plans restent sans épaisseur. Les rapports et captures de cette révision sont joints.

La sortie de suite complète conservée dans le dossier parent précède cette révision ; les régressions supplémentaires listées ici ont été exécutées après le correctif.
