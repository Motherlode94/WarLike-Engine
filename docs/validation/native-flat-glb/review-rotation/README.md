# Suivi de revue #721 — rotations du Mesh Collider plat

La correction entre le centre physique et le centre de rendu était initialement intégrée aux sommets du collider. Sa direction locale devenait périmée après une rotation pendant Play. Elle est désormais portée par une translation locale du collider, recalculée lors de la synchronisation Rapier et avant les requêtes physiques immédiates. Les triangles restent inchangés et le collider n’est pas reconstruit.

Un test de régression crée le collider incliné à 90°, puis le tourne vers zéro et plusieurs orientations XYZ, pour les trois axes plats. Il vérifie les rayons, distances et points de contact dans la même scène Rapier, avec et sans synchronisation explicite. Un autre test vérifie les normales d’un plan transformé par un nœud GLB dont une échelle est nulle : la normale géométrique transformée remplace l’inverse-transposée indéfinie.

Validation locale exécutée le 11 décembre 2026 avant publication : **54/54 tests ciblés**, **205/205 tests physiques/GLB**, deux configurations TypeScript réussies. Comparaison des **4 716 GLB** refaite : sommets et triangles identiques, normalisation des 4 653 volumétriques inchangée.

Le navigateur exécute maintenant **7 contrôles**. Le vrai Rapier WASM teste aussi les rotations pendant Play et dans le lecteur Web exporté, pour les trois axes, avec synchronisation et requêtes immédiates. Tous ces parcours passent, sans erreur de page ni erreur de matériaux. L’assertion de dérive des rayons est inférieure à 1e-5 m. Les plans restent sans épaisseur. Le résumé des résultats est joint ; le script navigateur et les tests Node reproduisent ces vérifications.

La sortie de suite complète et les captures conservées dans le dossier parent précèdent cette révision. Les régressions supplémentaires listées ici ont été exécutées après le correctif. Les journaux détaillés et nouvelles captures ont été conservés dans le commit local a07f7478 ; leur transfert reste suspendu pendant l’indisponibilité de l’environnement.
