# Transparence des GLB dans le rendu 3D — constats pour correction du moteur

Destinataire : la personne ou l'agent qui corrige le moteur de rendu. Ce document ne modifie aucun code du moteur.

**Nature des constats.** Ils viennent de la **lecture du code** de `js/core/viewport-3d-renderer.js` (état de `main` au commit `d51858c`), pas d'une observation à l'écran : aucun navigateur n'est disponible dans l'environnement où les créatures ont été produites. Chaque constat donne l'endroit du code, le mécanisme, le symptôme attendu, un moyen de le reproduire avec les slimes, et un critère d'acceptation. La première étape utile est de confirmer chaque symptôme dans un navigateur réel.

Les slimes (`assets/free/warlike/creatures/*.glb`) sont de bons cas d'essai : corps `Gel` en `alphaMode: BLEND` (alpha 0,62 à 0,94), noyau `Core` opaque à l'intérieur, appendices translucides (`Flame`, `Foam`, `Bubble`, `Gust`, `Wisp`, `Crystal`), membrane `doubleSided` sur le slime draconique.

## Ce que fait le moteur aujourd'hui

| Sujet | Code | Comportement |
|---|---|---|
| Lecture | `js/assets/real-models-3d.js`, création des `parts` | `alphaMode`, `alphaCutoff` et l'alpha de `baseColorFactor` sont lus. `doubleSided` n'est pas lu. |
| État GL | `bind(mesh)` : `gl.depthMask(mesh.alphaMode!=='BLEND')`, `gl.blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)`, seuil alpha 0,01 | Une partie BLEND teste la profondeur, ne l'écrit pas, et se mélange au fond. |
| Faces | `gl.disable(gl.CULL_FACE)` (deux endroits) | Les deux faces de chaque triangle sont toujours dessinées. |
| Ordre | `submit(position, draw, transparent, object)` puis `transparentDraws.sort((a,b)=>b.depth-a.depth)` | Les parties BLEND sont dessinées après les opaques, de la plus lointaine à la plus proche. La profondeur de tri est celle de `position`. |
| Clé de tri | appel `drawShape(part.mesh, position, …)` dans la boucle `cached.parts` | `position` est la position de l'**objet**, identique pour toutes ses parties. |
| Ombres | `if(shadowOnly)return` dans la branche transparente de `submit` | Une partie BLEND ne projette aucune ombre. |
| Instanciation | `mesh.alphaMode!=='BLEND'` dans la condition d'instanciation | Une partie BLEND n'est jamais regroupée : un appel de dessin par partie et par objet. |

## Constats

### T1 — Les parties translucides d'un même modèle ne sont pas triées entre elles

- **Mécanisme** : toutes les parties d'un objet ont la même profondeur de tri (la position de l'objet). Le tri étant stable, elles gardent l'ordre du fichier, quel que soit l'angle de la caméra. Comme aucune n'écrit la profondeur, la dernière dessinée recouvre les précédentes, même si elle est derrière.
- **Symptôme attendu** : en tournant autour du modèle, un appendice translucide situé **derrière** le corps apparaît **devant** lui (ou l'inverse), puis l'ordre semble « juste » sous un autre angle.
- **Reproduction** : `water-slime.glb`. Ordre des parties dans le fichier : corps `Body/Gel`, puis `Splash/Gel`, `Splash/Foam`, `Splash/Bubble`. Caméra de face, à hauteur du corps : les éclaboussures de l'arrière se dessinent par-dessus le corps. Même essai avec `wind-slime.glb` (rubans `Gust`) et `fire-slime.glb` (flammes vues de dessous).
- **Piste** : trier chaque partie BLEND par la profondeur de **son** centre (centre de la boîte englobante de la partie, transformé par l'objet et, pour un modèle animé, par la pose), pas par celle de l'objet.
- **Critère** : pour une caméra en orbite complète autour de `water-slime`, une éclaboussure n'est jamais dessinée devant le corps quand elle est derrière lui.

### T2 — Les faces arrière d'un volume translucide fermé se mélangent dans un ordre arbitraire

- **Mécanisme** : pas d'élimination des faces arrière, pas d'écriture de profondeur. Les triangles d'un même corps sont mélangés dans l'ordre du tampon de sommets. Selon l'angle, la paroi arrière est dessinée avant ou après la paroi avant.
- **Symptôme attendu** : opacité irrégulière sur un corps fermé — bandes ou plages plus denses qui changent quand la caméra tourne ; la paroi arrière se voit « par-dessus » l'avant sur une partie du corps.
- **Reproduction** : `slime.glb` (un seul corps translucide, alpha 0,8). Orbite lente : la densité du corps ne doit pas changer par plages.
- **Piste** : pour une partie BLEND non `doubleSided`, dessiner en deux passes avec `CULL_FACE` (faces arrière, puis faces avant), ou seulement les faces avant. Lire `doubleSided` dans le lecteur GLB pour ne pas éliminer les faces des membranes (`dragon-slime.glb`, matériau `Membrane`).
- **Critère** : l'image d'un corps fermé translucide est la même, à la symétrie près, pour deux angles opposés.

### T3 — Un modèle translucide ne projette presque pas d'ombre

- **Mécanisme** : la branche transparente de `submit` sort quand `shadowOnly` est vrai.
- **Symptôme attendu** : un slime ne laisse au sol que l'ombre de ses parties opaques (noyau, yeux, accessoires) : quelques taches au lieu d'une ombre de corps.
- **Reproduction** : `slime.glb` sur un sol éclairé par le soleil, ombres activées.
- **Piste** : faire projeter une ombre aux parties BLEND dont l'alpha dépasse un seuil (0,5 par exemple), ou une ombre atténuée par l'alpha.
- **Critère** : `slime.glb` projette une ombre de la forme de son corps.

### T4 — L'émission d'un matériau translucide est atténuée par son alpha

- **Mécanisme** : le fragment sort `vec4(couleur, baseColor.a)` avec un mélange `SRC_ALPHA` ; l'émission, ajoutée à la couleur, est donc multipliée par l'alpha.
- **Symptôme attendu** : les flammes (`Flame`, alpha 0,9, émission × 2,2) et les feux follets (`Wisp`) paraissent moins lumineux que le même matériau opaque.
- **À confirmer à l'écran** avant toute correction : l'effet peut être jugé acceptable.
- **Piste** : mélange prémultiplié (`ONE, ONE_MINUS_SRC_ALPHA`) avec la couleur diffuse multipliée par l'alpha et l'émission ajoutée telle quelle.

### T5 — La clé de tri d'un objet est son origine, pas son volume

- **Mécanisme** : même cause que T1, entre objets différents.
- **Symptôme attendu** : un petit objet translucide placé contre un grand (un slime au pied du roi slime, 2,4 m de haut et 3 m de large) peut passer devant ou derrière à tort quand leurs origines sont proches en profondeur.
- **Piste** : la correction de T1 (profondeur du centre de la partie) règle aussi ce cas dans la plupart des situations.

### T6 — Coût : un appel de dessin par partie translucide

- **Mécanisme** : les parties BLEND sont exclues de l'instanciation.
- **Effet** : 30 slimes à l'écran = 30 × (1 à 4 parties translucides) appels non regroupés, en plus des parties opaques.
- **Ce n'est pas un défaut visuel** ; à mesurer avant d'optimiser.

## Ce qui est correct d'après le code

- Un objet opaque **à l'intérieur** d'un volume translucide (le noyau d'un slime) : il est dessiné avant, avec écriture de profondeur ; le corps se mélange par-dessus.
- Un objet opaque **devant** un translucide : le test de profondeur l'en protège.
- La couleur par matériau (`materialColors`) garde l'alpha du matériau d'origine.
- Les objets translucides sont retriés pour chaque caméra dans le chemin multi-caméras.

## Vérification proposée

Un essai en navigateur réel qui charge `water-slime.glb`, `slime.glb` et `dragon-slime.glb`, place la caméra à 0°, 90°, 180° et 270°, et compare des pixels choisis (centre du corps, une éclaboussure arrière, la membrane d'une aile) permettrait de fixer T1 et T2 par un test de non-régression.
