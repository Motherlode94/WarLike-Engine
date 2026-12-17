# MESHY.AN.01 — Inventaire des dix personnages riggés et premier personnage animé

Date : 13 décembre 2026 · Dépôt : `main` @ `5e4a48c5` plus la branche `meta/meshy-cert02-orientation-metadata`.
Aucun fichier du moteur n'est modifié. Les dix GLB maîtres riggés, leurs textures, leurs identifiants et leurs chemins sont intacts.

## 1. Inventaire des dix personnages riggés

Dossier `assets/free/warlike/realistic-assets/characters/generic/<nom>/<nom>_rigged.glb`. Les fichiers ont été lus directement, puis passés dans les fonctions du moteur (`parseGlb`, `createHumanoidAvatar`, `inspectHumanoidRestPose`, `resolveAnimationClip`, `deformGlbParts`) exécutées sous Node. Détail complet : `rig-inventory.json`.

| Modèle | Os | dont doigts | 21 os du corps | Jambes sous | Influences | Avatar : os reconnus | Pose de repos | Clip | Durée (s) | Triangles | Taille (Mo) |
|---|---:|---:|---|---|---:|---:|---|---|---:|---:|---:|
| `insurgent-masked` | 61 | 40 | oui | Spine | 12 | 49 | bras le long du corps | `Armature` | 1,042 | 482 005 | 22,4 |
| `operator-black` | 53 | 32 | oui | Spine | 12 | 43 | bras le long du corps | `Armature` | 1,042 | 476 473 | 22,2 |
| `pilot-flight-suit` | 61 | 40 | oui | Spine | 8 | 49 | bras le long du corps | `Armature` | 1,042 | 471 920 | 19,1 |
| `sniper-ghillie` | 37 | 16 | oui | Spine | 12 | 31 | bras le long du corps | `Armature` | 1,042 | 484 015 | 22,5 |
| `soldier-light-uniform` | 61 | 40 | oui | Spine | 8 | 49 | bras le long du corps | `Armature` | 1,042 | 471 246 | 19,4 |
| `soldier-multicam-backpack` | 41 | 20 | oui | Spine | 12 | 34 | bras le long du corps | `Armature` | 1,042 | 483 717 | 23,1 |
| `soldier-multicam-kneepads` | 45 | 24 | oui | Spine | 12 | 37 | bras le long du corps | `Armature` | 1,042 | 481 360 | 23,1 |
| `soldier-olive-backpack` | 49 | 28 | oui | Spine | 12 | 40 | bras le long du corps | `Armature` | 1,042 | 484 867 | 22,7 |
| `soldier-olive-heavy-vest` | 53 | 32 | oui | Spine | 12 | 43 | bras le long du corps | `Armature` | 1,042 | 483 016 | 23,3 |
| `special-ops-nvg` | 57 | 36 | oui | Spine | 8 | 46 | bras le long du corps | `Armature` | 1,042 | 474 904 | 19,7 |

Points communs aux dix fichiers :

- **Export** : Blender glTF I/O 4.2, un nœud racine `Armature`, un seul maillage skinné, une texture JPEG intégrée.
- **Noms d'os** : ceux de Mixamo sans le préfixe `mixamorig:` (`Hips`, `Spine`, `Spine1`, `Spine2`, `Neck`, `Head`, `LeftArm`, `LeftForeArm`, `LeftHand`, `LeftUpLeg`, `LeftLeg`, `LeftFoot`…), plus `Head_top`. Les 21 os du corps sont présents partout.
- **Pas d'os d'orteils** (`ToeBase` absent).
- **Doigts inégaux** : de 16 à 40 os de doigts selon le modèle. Trois modèles seulement ont exactement le même squelette de 61 os (`insurgent-masked`, `pilot-flight-suit`, `soldier-light-uniform`).
- **Jambes accrochées à `Spine`**, et non à `Hips` comme dans Mixamo et dans les personnages WarLike.
- **Pose** : le maillage est lié en T-pose (matrices de liaison inverses), mais la pose de repos écrite dans les nœuds a les bras le long du corps (largeur 0,63 à 0,79 m). Les deux ne coïncident pas.
- **Poids** : 8 à 12 influences par sommet (2 ou 3 jeux `JOINTS_n` / `WEIGHTS_n`), stockées en octets normalisés.
- **Un seul clip, nommé `Armature`** : 1,04 s, 26 clés à 24 images par seconde, translation, rotation et échelle sur chaque os. C'est un cycle de déplacement sur place (foulée de 0,98 à 1,09 m d'avant en arrière).
- **Maillage très lourd** : 471 246 à 484 867 triangles par personnage.

## 2. Compatibilité avec le moteur

| Fonction | État | Constat |
|---|---|---|
| **Avatar humanoïde** | compatible avec un avertissement | Les 15 os obligatoires sont reconnus sur les dix modèles (31 à 49 correspondances, doigts compris). Aucune erreur. Avertissement sur les dix : « Pose de repos non T-Pose ». |
| **Animator (états automatiques)** | non exploitable tel quel | Le clip s'appelle `Armature` : aucun des états `idle`, `walk`, `run`, `jump`, `attack`, `death` ne le trouve. Il faut le choisir à la main, et il n'existe qu'un clip. |
| **Reciblage humanoïde / Mixamo** | faussé par la pose de repos | Le reciblage du moteur applique les écarts de rotation par rapport à la pose de repos. Avec un repos bras baissés face à une source en T-pose, les bras reciblés sont décalés d'autant. Les noms d'os conviennent ; aucun clip Mixamo réel n'a été essayé. |
| **Déformation (skin)** | approchée et trop lente | Le moteur lit le premier jeu de 4 influences et renormalise : les 4 à 8 autres sont ignorées. Une passe de skin prend environ 56 ms par personnage sous Node, pour une image à 60 Hz qui en dure 16,7. |
| **Passage statique → animé** | saut vertical | Sans animation, le moteur affiche le maillage brut, centré sur l'origine. Dès qu'un clip joue, le squelette pose les pieds à l'origine : le corps monte d'environ une demi-hauteur (0,85 m). Mesuré avec les fonctions du moteur, pas dans le navigateur. |
| **IK** | non testée | L'IK du moteur s'appuie sur l'Avatar, qui est reconnu. L'absence d'os d'orteils limite l'IK des pieds. |
| **Bone Sockets** | possible par nom d'os | Les maîtres n'ont aucun nœud d'attache (`Socket_…`). Le composant Socket peut viser un os par son nom. Non testé sur les maîtres. |

En résumé : les dix rigs sont de bons squelettes de départ, mais aucun maître n'est exploitable tel quel en jeu (maillage trop lourd, un seul clip mal nommé, pose de repos incohérente).

## 3. Premier personnage animé : `soldier-light-uniform`

Nouveau fichier `soldier-light-uniform_animated.glb`, à côté du maître. Nouvelle fiche de catalogue `…-soldier-light-uniform-animated` (`sourceVariant: "animated"`, `derivedFrom` le maître riggé). Le maître n'est pas modifié.

| | Maître riggé | Dérivé animé |
|---|---:|---:|
| Triangles | 471 246 | 15 998 |
| Taille du fichier | 19,4 Mo | 4,0 Mo |
| Passe de skin (Node) | 56 ms | 1,93 ms |
| Influences par sommet | 8 | 4 |
| Clips | 1 (`Armature`) | 12 |
| Pose de repos vue par l'Avatar | autre, avec avertissement | T-pose, sans avertissement |
| Nœuds d'attache | 0 | 6 |

### Ce qui est conservé

- Le squelette, les noms et l'ordre des 61 os, les matrices de liaison inverses.
- La texture : les octets JPEG du maître sont recopiés tels quels, sans réencodage (vérifié par empreinte dans le test).
- Le matériau, les proportions et l'orientation (face à +Z).

### Ce qui change dans le fichier dérivé

1. **Maillage décimé** de 471 246 à 15 998 triangles (Blender 5.3.1, Decimate en mode collapse, après soudure des sommets en double). UV et poids sont interpolés par Blender ; les poids sont limités aux 4 os les plus forts et renormalisés (perte moyenne 0,4 %, maximale 18 % sur un sommet).
2. **Pose de repos remise sur la pose de liaison** (T-pose), lue dans les matrices de liaison inverses. Maillage statique et pose de repos coïncident (écart inférieur à 0,000001) : plus de saut quand un clip démarre.
3. **Jambes rattachées à `Hips`** au lieu de `Spine`. Les matrices de liaison ne changent pas ; seule la hiérarchie change. Sans cela, chaque inclinaison du buste soulevait les pieds.
4. **Douze clips WarLike** recopiés depuis `assets/free/warlike/characters/civilian-man.glb` avec la fonction de reciblage du moteur (`retargetHumanoidClip`), à 30 images par seconde : `Idle`, `Walk`, `Run`, `Sprint`, `Jump`, `Crouch`, `Sit`, `Attack`, `Aim`, `Carry`, `Interact`, `Death`.
5. **Contact au sol** : après le reciblage, la hauteur du bassin est corrigée clé par clé à partir du maillage skinné. Dans les neuf clips au sol, le point le plus bas du corps est exactement au sol ; `Run`, `Sprint` et `Jump` gardent la hauteur de vol de la source.
6. **Six nœuds d'attache** marqués `extras.warlikeSocket` : `Socket_RightHand`, `Socket_LeftHand`, `Socket_Back`, `Socket_Head`, `Socket_RightHip`, `Socket_LeftHip`. Ils sont posés à l'origine de leur os, sans décalage : la prise en main d'une arme reste à régler.

Outils, dans `scripts/assets/meshy-animated/` : `decimate-rigged-character.py` (Blender) puis `build-animated-character.mjs` (Node, fonctions du moteur). Le fichier porte sa provenance dans `asset.extras.warlikeAnimation` (empreintes du maître, de la source des clips et de la texture).

### Vérifications

- `tests/meshy-animated-character.test.mjs` (3 tests) : maître intact et texture identique, Avatar en T-pose sans avertissement, 6 nœuds d'attache, 12 clips, états `idle` / `walk` / `run` / `jump` / `attack` / `death` résolus, pieds au sol, accroupi plus bas, saut décollé, mort allongée, boucles fermées.
- Poses de chaque clip : `animated-soldier-poses.jpg` (rendu hors moteur, texture réelle).
- **Navigateur réel** (`scripts/test-meshy-an01-browser.mjs`, Chromium 158 headless, WebGL logiciel) : la scène `meshy-an01-test-scene.json` est importée par l'import de scène de l'éditeur ; sept soldats jouent chacun un clip (`Idle`, `Walk`, `Sprint`, `Jump`, `Crouch`, `Aim`, `Death`). Modèle prêt, textures complètes, animation en mouvement en Play, scène restaurée après Stop, GLB identique dans l'export Web, animation en mouvement dans le jeu exporté, aucune erreur. Captures : `browser-play.jpg`, `browser-export.jpg` ; rapport : `browser-report.json`.

### Limites

- **Clips sans arme** : la source est un civil. Le soldat marche, vise et frappe à mains nues. Les clips armés (`Aim` avec fusil, `Sling`…) viendront d'un soldat WarLike, une fois les prises en main réglées.
- **`run` joue `Sprint`** : c'est la règle de nommage du moteur, comme pour les personnages WarLike.
- **Doigts et orteils** : les doigts ne sont pas animés (le personnage source n'a qu'un os de doigts par main) ; il n'y a pas d'os d'orteils.
- **Scène de test** : les soldats sont posés à 0,25 m, le dessus du Terrain de départ, en attendant la PR #774.
- **Non vérifié** : GPU matériel et fréquence d'images réelle, glisser-déposer du personnage, IK, accrochage d'une arme à un Socket, un vrai clip Mixamo, plusieurs dizaines de soldats à l'écran.
- La décimation demande Blender : elle n'est pas rejouée par la CI. Le test vérifie le fichier livré, pas sa reconstruction.

## 4. Suite proposée (chantiers distincts)

1. Appliquer la même chaîne aux neuf autres personnages riggés.
2. Clips armés et réglage des six nœuds d'attache, avec une arme du catalogue.
3. Rigging des seize personnages statiques convertis (dont trois ne sont pas en T-pose).
