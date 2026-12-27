# Rendu 3D : tri par frustum et instanciation (29 novembre 2026)

Référence : Unity 6000.6, « Occlusion and frustum culling », « GPU instancing ».

## Ce qui change

- **Tri par frustum** (`js/core/frustum-culling-3d.js`) : un objet dont la sphère englobante est hors du champ de la caméra n'est ni posé (animation de squelette) ni dessiné. S'il peut encore projeter une ombre visible, il est gardé pour la passe d'ombre seulement.
- **Instanciation** (`js/core/instancing-3d.js`, extension `ANGLE_instanced_arrays`) : les maillages statiques identiques (même maillage, même rugosité et métal) partent en un seul appel de dessin, avec position, échelle, rotation et couleur par instance.

Interrupteurs : `view3d.frustumCulling=false`, `view3d.instancing=false`. Compteurs de la dernière image : `view3d.lastCullStats`, `view3d.lastInstanceStats`.

## Ce qui n'est jamais trié ni instancié

- Tri désactivé quand plusieurs caméras réutilisent la même liste de dessin : pile de caméras, aperçu d'une caméra sélectionnée, aperçu Timeline.
- Jamais triés : routes, carrefours, terrains, eau, objets portant des sockets (un objet tenu en main dépend de leur pose), aperçus de placement.
- Jamais instanciés : objets avec squelette, objets enfants (matrice de parent), matériaux transparents. Un maillage utilisé une seule fois garde le chemin ordinaire.
- Sans l'extension WebGL, le rendu reste celui d'avant.

## Mesure sur WARLIKE ONE (273 objets, Play, 1280×720)

Chrome en rendu logiciel (SwiftShader), mêmes images, options basculées dans la même session. Appels de dessin et triangles incluent la passe d'ombre.

| Vue | Réglage | Appels de dessin | Appels WebGL | Triangles |
| --- | --- | ---: | ---: | ---: |
| Ville en face | avant | 1 862 | 87 376 | 1 432 864 |
| Ville en face | tri + instanciation | 794 | 39 328 | 1 432 864 |
| De côté | avant | 1 862 | 87 376 | 1 432 864 |
| De côté | tri seul | 299 | 13 978 | 479 856 |
| De côté | tri + instanciation | 77 | 4 074 | 479 856 |
| Dos à la ville | avant | 1 862 | 87 376 | 1 432 864 |
| Dos à la ville | tri + instanciation | 61 | 3 306 | 423 036 |

Temps JavaScript du rendu : environ 85 ms par image avant ; environ 20 ms de côté ou de dos ; inchangé quand toute la ville est à l'écran.

Comparaison d'images (960×540, scène figée) : tri actif avec 57 objets écartés et 36 gardés pour l'ombre, image identique au pixel près. Avec l'instanciation, 6 à 43 pixels sur 518 400 diffèrent légèrement (écart maximal 39 sur 255).

## Suite (même jour) : passe d'ombre et pose des squelettes

- **Passe d'ombre** : un objet hors du volume d'ombre du soleil n'y est plus dessiné. Valable aussi avec une pile de caméras, le volume étant le même pour toutes.
- **Pose des squelettes** (`deformGlbParts`) : boucle réécrite sans fermeture ni tableau temporaire par sommet. Résultat identique bit à bit à l'ancienne formule (test `tests/skinning-hot-loop.test.mjs`) ; 2,1 ms → 1,1 ms par pose pour un soldat de 8 982 sommets, 4,8 ms → 1,9 ms pour le mannequin de 41 232 sommets (Node, même machine).

| Vue | Réglage | Appels de dessin | Appels WebGL | Triangles |
| --- | --- | ---: | ---: | ---: |
| Ville en face | avant tout | 1 862 | 87 376 | 1 432 864 |
| Ville en face | lot précédent | 794 | 39 328 | 1 432 864 |
| Ville en face | maintenant | 477 | 23 715 | 1 201 714 |

Images comparées en vue large (268 objets hors du volume d'ombre) et en vue rapprochée (52) : identiques au pixel près, instanciation coupée.

## Limites

- Mesures en rendu logiciel uniquement : le temps d'image y est dominé par le remplissage des pixels, pas par les appels. Le gain en images par seconde sur un vrai GPU n'a pas été mesuré.
- Quand toute la scène est à l'écran, le nombre de triangles ne baisse pas. Il n'y a ni occlusion (objets cachés derrière d'autres) ni niveaux de détail automatiques.
- Un personnage animé hors champ ne fait plus avancer son clip simple ; il reprend à son retour à l'écran. L'Animator (graphe) continue d'évoluer.
- Non vérifié : Firefox, Edge, mobile, ZIP exporté de WARLIKE ONE.

## GPU.01 — capacité GLB multi-modèles et poses identiques (27 décembre 2026)

Le moteur n'augmente pas la VRAM physique du GPU. Il décrémente la quantité
de données à transmettre et conserver, et regroupe les soumissions de rendu
lorsque les données sont identiques.

- Les GLB statiques sont indexés **sans perte** lorsque cela réduit leur
  allocation de buffers : positions, normales, couleurs, UV de base et UV
  de toutes les cartes sont comparés. Les indices 32 bits exigent
  `OES_element_index_uint` ; sinon, les maillages incompatibles conservent
  les buffers d'origine. Le triangle et son ordre ne changent pas.
- Les modèles opaque/masked identiques peuvent être instanciés lorsqu'ils
  partagent **exactement** la même pose. Une pose différente, un masque,
  un mélange, une configuration de rig, le mirroring ou l'IK dépendant de
  la scène conservent l'évaluation indépendante. Les transparences restent
  dans le chemin de tri existant. Les ombres utilisent les mêmes buffers.
- Un parent d'organisation dont la correction affine est l'identité
  n'empêche plus l'instanciation ; les matrices affines non triviales
  (shear, transformation supplémentaire) restent dans le chemin individuel.
- Les ressources GLB sorties de la scène et inutilisées depuis plus de
  300 images de rendu sont libérées (collecte toutes les 120 images).
  Les GLB encore référencés, même cachés ou désactivés, et leurs LODs restent
  résidents ; les chargements abandonnés sont protégés par le contrôle
  d'identité de l'entrée du cache.
- `view3d.modelGpuStats()` expose les octets demandés pour les buffers de
  géométrie, une estimation RGBA des textures, les économies d'indexation,
  le nombre de modèles résidents et les ressources récupérées. Ce n'est pas
  une mesure de la VRAM totale du pilote. `view3d.lastInstanceStats` expose
  aussi le nombre de soumissions d'instances posées.
  `view3d.staticIndexing=false` avant chargement désactive la nouvelle
  indexation ; `view3d.instancing=false` conserve le chemin individuel.

### Vérifications locales (Node, sans GPU)

- 31 tests ciblés exécutés, dont 14 nouveaux. Les attributs des GLB réels
  reconstruits à partir des indices sont identiques bit par bit.
- Deux GLB statiques du dépôt (arbre et camion) : 23 040 → 8 376 octets
  demandés pour leurs buffers géométriques, soit **−63,6 %** ; les textures
  ne sont pas incluses.
- Trois GLB à rig utilisés dans Iron Defiance (Garde de Fluvia, SUV de luxe,
  hélicoptère de transport), 100 copies chacun, même pose exacte et
  matériaux identiques par modèle : 9 100 soumissions opaques individuelles
  → 91 groupes instanciés pour une passe, calculé avec le vrai module de
  groupement. Les tableaux déformés sont identiques au sampler original.
  Cette mesure ne signifie pas que 300 unités rendent à 60 FPS : elle ne
  simule ni phases d'animation différentes, ni ombres locales, ni débit
  de pixels, et n'est pas un test de temps GPU.

Un scénario synthétique complémentaire de 300 identités de maillages distinctes confirme que les 300 restent résidentes tant qu’elles sont référencées ; retirer 200 références rend ces 200 entrées récupérables. Il ne prouve pas qu’un GPU physique peut héberger les textures de 300 GLB différents.

La validation de l'éditeur réel, de l'export Web et des performances sur
un GPU matériel reste nécessaire. Chromium n'a pas pu être démarré dans
l'environnement de développement local.
