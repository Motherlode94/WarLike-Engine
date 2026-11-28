# Native checkpoint menu

Le menu de pause et de défaite propose Reprendre au checkpoint lorsqu’un checkpoint existe. La même validation protège le bouton et l’action Blueprint restoreCheckpoint : les données absentes, corrompues ou d’un autre projet sont refusées avant la modification de la phase ou de la scène. La reprise restaure la scène, la santé, l’inventaire, les variables et les objectifs. Une restauration en attente est traitée même après le verrouillage Game Over du runtime 2D.

Validation : tests Node, Play 2D/3D, Stop, sauvegarde/réouverture et export Web isolé. Les champs inconnus des projets anciens restent conservés. Les workflows dédiés produisent captures et rapport.

En 3D, la mort du personnage contrôlé ouvre automatiquement le menu de défaite. Les événements Blueprint de mort, y compris leurs attentes en cours, sont traités avant cette issue par défaut : soins, résurrection, changement de scène, restauration et issue explicite restent prioritaires. Une mort causée au milieu des Blueprints est vérifiée à l’image suivante pour laisser ces événements observer la transition. Battlefield et Company conservent leurs règles de réapparition ou de victoire ; les invités ne décident pas de l’issue de la partie.

La défaite libère le verrouillage de la souris et les touches maintenues. Un clic dans le jeu 3D après un bouton HUD redonne le focus clavier au Canvas, y compris dans l’export Web.
