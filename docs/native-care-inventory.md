# Soins et transferts natifs

Dans Blueprint → Ajouter une action → Personnage & inventaire :

- **Consommer un objet de soin** : choisir l’objet cible, l’identifiant de stock (par exemple `medkit`) et les points rendus. Un objet est consommé seulement si la santé augmente. Cette action ne ressuscite pas un personnage mort ; `Définir la santé` reste l’action explicite pour cela.
- **Transférer un objet** : choisir le destinataire, l’identifiant et la quantité. Source 0 désigne l’objet portant le comportement ; un ID positif désigne un autre inventaire de scène. La capacité, les quantités et les emplacements équipés sont respectés.

`lastItemActionSucceeded` vaut vrai ou faux après ces actions et peut servir dans une condition Blueprint. Un échec de transfert ne donne ni ne retire d’objet. Les données d’inventaire non prises en charge sont conservées et l’action retourne faux ; aucune migration silencieuse n’est effectuée. Les soins directs et les commandes existantes restent disponibles.

Le parcours Chromium clique les boutons d’un Canvas de jeu, observe la santé et les deux stocks dans les boucles natives 2D/3D, vérifie Stop, sauvegarde/rechargement/réouverture puis répète le parcours dans les archives Web isolées. Les accès externes sont bloqués lors du test d’export.
