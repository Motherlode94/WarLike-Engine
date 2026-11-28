# Native checkpoint menu

Le menu de pause et de défaite propose Reprendre au checkpoint lorsqu’un checkpoint existe. La même validation protège le bouton et l’action Blueprint restoreCheckpoint : les données absentes, corrompues ou d’un autre projet sont refusées avant la modification de la phase ou de la scène. La reprise restaure la scène, la santé, l’inventaire, les variables et les objectifs. Une restauration en attente est traitée même après le verrouillage Game Over du runtime 2D.

Validation : tests Node, Play 2D/3D, Stop, sauvegarde/réouverture et export Web isolé. Les champs inconnus des projets anciens restent conservés. Les workflows dédiés produisent captures et rapport.
