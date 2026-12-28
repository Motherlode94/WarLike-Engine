# REALISTIC.CERT.01 — Soldats animés

Les 16 variantes animées conservent leurs identifiants, leurs emplacements d’équipement et les clips historiques. Le contrôleur commun est fourni sur les nouveaux prefabs. Pour une scène qui embarque déjà sa propre copie du graphe, dupliquer la scène puis reprendre le graphe Animator du nouveau prefab sur la copie. Reporter les transitions personnalisées avant de remplacer l’ancien graphe. Aucun script de scène ne fait l’objet d’une migration automatique.

| Commande | Comportement attendu |
| --- | --- |
| Vitesse mesurée | Repos à 0, marche à 2,2, course à 5,5 et sprint à 7,5 avec mélange progressif. La variante armée dépend de `armed`. |
| Perte du contact avec le sol puis retour | `Jump_Air`, puis `Land` et retour au déplacement. Le contrôleur de mouvement reste responsable de l’impulsion et de la gravité. |
| Booléen `sit` | Activer au sol pour s’asseoir, désactiver pour repartir. |
| Booléen `carry` | Activer pour le portage, désactiver pour repartir. Le script de jeu gère l’objet porté. |
| Déclencheur `interact` | Une interaction puis retour automatique. |

Lancer les activités depuis la locomotion au sol, avec ou sans arme. Désactiver la visée et la position accroupie avant de les demander. La mort est prioritaire.

## Contrôle visuel

Chaque ligne montre les sommets déformés par le moteur avec un éclairage neutre, sans textures. Les quatre dernières colonnes utilisent le fusil d’assaut T1 attaché à la main. Les instants sont respectivement 21 %, 52 %, 33 %, 60 %, 40 %, 52 %, 20 %, 25 %, 35 % et 48 % de chaque clip. La hauteur du saut dépend de la physique et ne figure pas sur la planche.

![Chine, RD Congo, France, Allemagne](poses-1.jpg)
![Iran, Irak, Israël, Japon](poses-2.jpg)
![Russie, Ukraine, USA Army, USA](poses-3.jpg)
![Commando, mercenaire PMC, insurgé et équipage](poses-4.jpg)

Les gants gardent la géométrie des maillages d’origine. Les 30 phalanges sont ajustées par estimation géométrique et les prises varient selon la famille d’armes. Ces instantanés ne garantissent pas le contact de chaque doigt sur chaque poignée. Vérifier en gros plan les armes choisies dans la scène de jeu.

## Reproduction

Depuis la racine, exécuter `node --test tests/nation-soldiers.test.mjs`. Les contrôles portent sur le graphe, la déformation, les poids des 52 articulations, les sockets et les huit familles d’armes. Pour régénérer les données à partir des sources, lancer dans cet ordre les deux commandes suivantes avec Node, Python 3, NumPy et Pillow disponibles.

```sh
node scripts/assets/meshy-animated/build-nation-soldiers.mjs
node scripts/assets/build-weapon-animations.mjs
```
