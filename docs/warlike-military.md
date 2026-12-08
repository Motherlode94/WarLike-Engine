# WarLike Originals · Forces armées

Sept armées **fictives**, vingt-quatre rôles chacune (seize d'origine, huit du lot MIL.01), pour Iron Defiance (RTS) et Broken Front (FPS/TPS). 189 soldats riggés, skinnés et animés, 9 armes en objets séparés, licence **CC0**. Ce ne sont que des ressources : aucun gameplay (WL-ENGINE-001).

Ils sont construits par la même chaîne que [les personnages](warlike-characters.md) : mêmes deux bases, même squelette Mixamo, mêmes sockets, mêmes douze clips, plus ce qui suit.

| Armée (id) | Inspiration demandée | Casque | Protection | Fusil | Camouflage d'origine |
|---|---|---|---|---|---|
| Garde de Fluvia (`fluvia`) | RDC | bombe légère à bandeau, béret rouge | brêlage de poitrine, manches retroussées | crosse et garde-main bois | forêt, grandes bandes |
| Brigade Hexa (`hexa`) | France | rails latéraux, platine frontale | porte-plaques camouflé, grande poche ventrale | bullpup à poignée de transport | forêt, grandes taches |
| Coalition Atlas (`coalition`) | États-Unis | coupe haute, casque radio et micro | porte-plaques, trois chargeurs, coudières | carabine à rail et viseur | désert |
| Front Boréal (`boreal`) | Russie | bombe ronde, lunettes sur le casque, chapka | gilet long, col haut, protège-aine, grand sac | crosse et garde-main bois | hiver |
| Armée du Jade (`jade`) | Chine | bombe à rebord | gilet à col, deux poches, coudières | bullpup | urbain |
| Garde des Steppes (`steppe`) | Ukraine | couvre-casque, rails, bandes d'identification aux bras | porte-plaques camouflé | carabine | forêt, petits motifs |
| Force Akatsu (`akatsu`) | Japon | bombe profonde à couvre-nuque | gilet à protège-nuque, guêtres | carabine | forêt, points |

Les noms, insignes, uniformes et armes sont inventés. Aucun drapeau ni emblème réel. Les armes sont des formes de jeu vidéo, sans mécanisme ni données techniques. Le personnel de santé porte une croix verte, pas la croix rouge (emblème protégé).

**Rôles** : fantassin, infanterie légère, infanterie lourde, officier, commandant, éclaireur, tireur de précision, soutien (mitrailleur), infirmier, sapeur-ingénieur, forces spéciales, équipage de blindé, pilote, antichar, antiaérien, logistique. Chaque rôle change la silhouette : coiffure, protection, sac, arme, accessoires (jumelles, radio à antenne, tube lance-missile dans le dos, sac médical, pelle et touret, casque de pilote à visière et masque…). Hommes et femmes, plusieurs carnations dans chaque armée.

Planches : `docs/warlike-military/<armée>.webp` (tous les rôles) et `docs/warlike-military/clips.webp` (les clips).

## Lot MIL.01 : huit rôles de plus

Ajoutés après les seize premiers, sans changer un seul fichier ni identifiant existant (`<armée>-<rôle>`).

| Rôle (id) | Ce qui le distingue |
|---|---|
| Recrue (`recruit`) | tenue seule, coiffure souple, ni gilet ni sac |
| Grenadier (`grenadier`) | lance-grenades à barillet, cartouchière de grenades en travers du torse |
| Mitrailleur lourd (`heavygunner`) | mitrailleuse lourde, gilet lourd, sac de munitions avec goulotte d'alimentation, trépied replié sur le sac |
| Opérateur mortier (`mortar`) | tube en travers du dos, plaque de base contre le sac, bipied replié |
| Démineur (`eod`) | combinaison lourde (torse, bras, jambes, col haut), casque à grande visière, détecteur en bandoulière ; sans fusil |
| Opérateur radio (`radio`) | poste dorsal, antenne fouet d'un mètre, antenne courte, combiné sur l'épaule |
| Opérateur drone (`droneop`) | quadricoptère replié sur le sac, télécommande sur la poitrine, lunettes de pilotage sur la coiffure |
| Parachutiste (`para`) | casque de saut, sac de parachute, harnais (poitrine et cuisses), ventral de secours à poignée rouge |

Deux armes de plus en objets séparés : `grenade-launcher`, `heavy-machine-gun`. Trois matériaux propres au lot : `BombSuit`, `Drone`, `Canopy`. Chaque soldat du catalogue a désormais un **collider conseillé** (`collider` : capsule en mètres ; le moteur ne l'applique pas tout seul).

Planche : `docs/warlike-military/mil01.webp` (armée Coalition Atlas, face et dos).

## Équipement indépendant

179 pièces en objets séparés dans `gear/` (paquet « Équipement militaire »), une par armée et par type : 10 coiffures et casques, 12 sacs et paquetages, 2 lance-roquettes, la télécommande de drone et le détecteur de mines. Elles s'attachent et se détachent une à une sur un socket, sans toucher au personnage.

- **Pivot** : l'origine de chaque pièce est le socket où elle s'accroche (`attach.socket`, `attach.pivot: "socket"`). Posée sur ce socket sans décalage, elle tombe exactement où le soldat d'origine la porte. Les coiffures vont sur `Socket_Head`, les sacs, lance-roquettes et outils sur `Socket_Back`.
- **Rien ne flotte** : ce qui n'a de sens que sur un corps (bretelles autour des épaules, goulotte vers la hanche, harnais, coquilles d'écoute, cagoule) reste sur le soldat et n'est pas dans la pièce seule.
- **Détail propre aux pièces** : bretelles et boucles sur le sac lui-même, poignée, sangles de compression, façade des radios (boutons, écran, grille), manettes, boutons et antennes de la télécommande, boucle de jugulaire, molette et vis des casques. Ce détail n'existe que dans les pièces : les fichiers des soldats ne changent pas.
- **Deux vignettes** par pièce : seule (`thumbnailUrl`) et portée (`wornPreviewUrl`). Planche : `docs/warlike-military/gear.webp`.
- **Matériaux** nommés comme sur le soldat (`Helmet`, `Pack`, `Webbing`, `Radio`…), donc recolorables de la même façon.
- **Sockets des soldats** : `Socket_Head`, `Socket_Back`, `Socket_RightHand`, `Socket_LeftHand`, `Socket_RightHip`, `Socket_LeftHip`, `Socket_Weapon`, `Socket_Sling`. Il n'y a pas de `Socket_Chest` : l'ajouter changerait les 189 fichiers. La télécommande, portée sur la poitrine, a donc son pivot sur `Socket_Back`.
- **Intersections pendant les clips** : `node scripts/assets/check-warlike-military-gear.mjs` compare, pour chaque clip, la position des coudes, poignets et doigts à la boîte de chaque sac et lance-roquettes. Résultat : le coude gauche frôle les poches latérales du sac médical en `Run` et `Sprint` (jusqu'à 1,9 cm) et entre de 4 cm dans la boîte englobante du lance-missile antiaérien en `Sprint` (boîte large autour d'un tube en biais). Rien d'autre.

## États d'usure

Pas de seconde géométrie pour un soldat « endommagé » : trois palettes de plus par soldat, à choisir dans l'Inspector comme les camouflages : `état · usé`, `état · boue`, `état · brûlé`. Elles salissent ou noircissent l'uniforme et l'équipement.

## Sprites 2D et 2.5D

Chaque soldat a un sprite de côté (`side/<id>.png`) et un sprite isométrique (`iso/<id>.png`), rendus depuis son modèle en pose `Idle`, à 64 px par mètre, fond transparent. Catalogue : `js/assets/warlike-military-2d.js` (`model3dId` renvoie au modèle 3D). Ce sont des images fixes : pas de sprites animés. Planche : `docs/warlike-military/sprites.webp`.

## Camouflage et matériaux interchangeables

L'uniforme est découpé en vraies zones de matériaux, `Camo1` à `Camo4`, par un bruit 3D propre à chaque armée. Il n'y a pas de texture. Changer ces quatre couleurs recolore donc tout l'uniforme.

- Chaque armée a quatre palettes : `forest`, `desert`, `urban`, `winter`.
- Elles sont dans le catalogue (`materialPalettes` de chaque entrée, et `warlikeMilitaryPalettes`) et dans les `extras` de chaque GLB.
- Le fantassin de chaque armée existe déjà dans les quatre environnements (`<armée>-rifleman-desert`…). La tenue d'hiver ajoute gants et cache-col, celle du désert lunettes et chèche.
- Les autres matériaux portent aussi un nom stable : `Insignia` (couleur de l'armée : écussons, bandes), `Vest`, `Helmet`, `Webbing`, `Pack`, `Boots`, `Gun`, `GunFurniture`…
- Les tissus ne sont jamais métalliques ; seuls les armes, boucles et outils le sont.

## Arme : dans les mains, dans le dos, ou lâchée

L'arme n'est plus soudée à la main. Elle suit un os à elle, `Prop_Weapon`, posé sur la main droite au repos. Sans rien faire, elle reste donc dans la main, y compris avec un clip Mixamo reciblé.

| Clips | Où est l'arme |
|---|---|
| Idle, Walk, Run, Sprint, Jump, Crouch, Sit, Aim, Attack | dans les mains (tenues à deux mains) |
| Interact, Carry, Climb | **dans le dos**, en bandoulière : les mains sont libres |
| Death | **lâchée** : elle tombe et reste au sol à côté du corps |
| Sling, Unsling | transition : passer l'arme dans le dos, la reprendre |

- La position dans le dos tient compte du sac de chaque rôle.
- Sockets ajoutés : `Socket_Weapon` (sur l'arme) et `Socket_Sling` (dans le dos).
- **Perdre vraiment l'arme** (ramassage, désarmement) : masquer le nœud `Weapon` du soldat et faire apparaître l'objet correspondant, `assets/free/warlike/military/weapons/<arme>.glb`. Le catalogue donne le lien (`weapon.prop`). L'objet a son origine dans la paume, comme `Socket_RightHand` : attaché à ce socket, il se place exactement comme l'arme d'origine. C'est le jeu qui décide ; le moteur ne le fait pas à sa place.
- Les soldats sans arme longue (officier, infirmier, pilote…) n'ont pas cet os. Ils ont treize clips de corps (les douze et Climb).

## Expressions du visage

Sept petits os sous la tête portent les sourcils, les paupières, la lèvre inférieure et les coins de la bouche : `Face_BrowL/R`, `Face_LidL/R`, `Face_Jaw`, `Face_MouthL/R`. Ils existent sur les soldats **et** sur les personnages existants (sauf le robot, sans visage).

| Clip | Effet |
|---|---|
| `Face_Neutral` | visage au repos |
| `Face_Happy`, `Face_Angry`, `Face_Sad`, `Face_Surprised`, `Face_Fear`, `Face_Pain` | l'expression est atteinte en 0,2 s puis tenue |
| `Face_Blink` | un clignement |
| `Face_EyesClosed` | yeux fermés |
| `Face_Talk` | parole en boucle (mâchoire et coins, sans synchronisation labiale) |

- Ces clips n'animent **que** les os du visage. Joués dans une **couche** de l'Animator (mode `override`, sans boucle), ils se posent sur n'importe quel clip du corps : la marche, la visée ou la course continuent. Le poids de la couche règle l'intensité.
- Sans rien faire : `Idle` cligne des yeux une fois par boucle, `Death` grimace puis ferme les yeux.
- Planche : `docs/warlike-military/expressions.webp`. Source : `scripts/assets/warlike-characters/face.mjs`. Tests : `tests/warlike-face.test.mjs`.
- Limites : pas d'os pour les yeux (le regard ne bouge pas), pas de synchronisation labiale, bouche faite de pièces rigides. Sous une cagoule, une visière ou un heaume, seuls les sourcils et les paupières se voient, ou rien.

## Animations

- **Interact** est refait : regard vers la cible, main qui monte, bras qui se tend coude fléchi, appui, retour.
- **Correction d'un défaut partagé** : dans Interact et Attack, le bras partait et revenait tendu à l'horizontale (pose en T) sur la première et la dernière image. Une pose-clé qui ne réglait qu'un côté (`RarmDown`) se mélangeait avec zéro au lieu de la valeur commune (`armDown`). C'est corrigé dans `animations.mjs`, donc aussi pour les 20 personnages existants, dont les GLB sont régénérés.
- **Climb** : montée d'échelle, bras et jambe opposés.

## Budgets

| Usage | Triangles | Matériaux (draw calls) |
|---|---|---|
| Soldat, FPS/TPS et RTS vue rapprochée | 4 500 à 7 000 (limite du test : 9 000) | 18 à 41 |
| Arme séparée | 490 à 750 | 2 ou 3 |

## Régénérer

```sh
node scripts/assets/build-warlike-military.mjs                                    # GLB, armes, catalogue js/assets/warlike-military.js
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military   # vignettes
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military --gear     # vignettes de l'équipement, seul et porté
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military --sprites  # sprites 2D et 2.5D
python3 scripts/assets/build-thumbnail-atlases.py                                 # vignettes regroupées
node scripts/assets/build-warlike-military.mjs                                    # catalogue avec vignettes
python3 scripts/assets/render-warlike-characters.py --dir assets/free/warlike/military --sheets /tmp/planches --only hexa
```

Sources, dans `scripts/assets/warlike-characters/` : `military.mjs` (armées, rôles, équipements, armes) et `military-clips.mjs` (clips et trajectoires de l'arme). `tests/warlike-military.test.mjs` vérifie que tout est à jour, le rig, les clips, la place de l'arme dans chaque clip, les palettes et les objets.

Un identifiant d'armée ne doit pas commencer par `atlas-` : l'outil de vignettes réserve ce préfixe.

## Limites et validations restantes

- **Navigateur réel** : non fait. Les vignettes et planches sont posées par le code du moteur (`parseGlb`, `sampleRigPose`, `deformGlbParts`) puis dessinées hors navigateur. L'import dans l'éditeur, Play, la sauvegarde et l'export Web restent à vérifier.
- **Niveaux de détail** : un seul niveau. À 18–41 matériaux par soldat, une armée RTS de plusieurs centaines d'unités demandera un LOD à matériaux fusionnés.
- **Poids** : 153 Mo pour la collection : 134 Mo de soldats (≈ 700 Ko chacun, clips inclus), 9 Mo d'équipement, 4 Mo de sprites, 8 Mo de vignettes. Aucun fichier n'est téléchargé avant d'être posé dans une scène.
- **LOD 1 et LOD 2** : pas encore produits pour les soldats (voir le lot MIL.01).
- **Camouflage** : motif à la taille des facettes (5 à 10 cm), pas de texture. Lisible en RTS, simple de près.
- **Mains** : toujours des moufles ; les doigts ne s'enroulent pas sur la poignée.
- **Tenues à deux mains** : calculées sur la base masculine ; sur la base féminine la crosse est à 2–3 cm de l'épaule.
- **Bandoulière** : pas de sangle modélisée. Pendant un fondu de l'Animator vers Interact, l'arme glisse de la main au dos ; jouer `Sling` avant pour un geste propre.
- **Sacs et tubes dans le dos** : ils peuvent traverser le sol dans Death et le dossier dans Sit.
- **Identifiants communs avec Opus** : aucune convention Opus trouvée dans les trois dépôts. Les identifiants `warlike-military-<armée>-<rôle>[-<environnement>]` sont stables ; la correspondance 2D/2.5D reste à définir.
- **Asset Store et Library** : pas encore synchronisés.

## Unités spéciales

Six opérateurs dans les sept factions (42 soldats), construits à partir de la garde-robe existante, sans nouvelle pièce : `commando`, `sniper` (tireur d'élite), `recon` (reconnaissance spéciale), `breacher` (assaut · effraction), `freefall` (chuteur opérationnel), `jtac` (contrôleur aérien avancé).

- Identifiants `warlike-military-<armée>-<rôle>`, mêmes clips, sockets, expressions, palettes et collider que les autres soldats ; Prefab et Animator Controller générés (`build-warlike-prefabs.mjs`).
- Aucun fichier existant n'est modifié : les équipements indépendants gardent leur soldat d'origine.
- Pas encore faits, car ils demandent de nouvelles pièces : nageur de combat, maître-chien.

## Armes tenues : modèles du lot WPN.01 (préparation, non vérifié en navigateur)

Le mesh `Weapon` des soldats armés est désormais construit à partir des armes autonomes de
`scripts/assets/warlike-vehicles/weapons.mjs` (lot WPN.01), à leur niveau de détail intermédiaire.

| Ancien style | Modèle maître |
| --- | --- |
| `ak` | `warlike-weapon-assault-rifle-k` |
| `bullpup` (± silencieux) | `warlike-weapon-assault-rifle-b` |
| `carbine` (± silencieux) | `warlike-weapon-carbine-m` |
| `dmr` | `warlike-weapon-marksman-rifle` |
| `lmg` | `warlike-weapon-light-machine-gun` |
| `gl` | `warlike-weapon-grenade-launcher` |
| `hmg` | `warlike-weapon-heavy-machine-gun` |

Inchangé : identifiants et chemins des soldats, squelette, os `Prop_Weapon`, sockets (`Socket_Weapon`, `Socket_Sling`,
`Socket_RightHand`), clips, nom du mesh (`Weapon`) et de ses matériaux (`Gun`, `GunFurniture`, `Lens`), couleur des
garnitures par armée. La poignée, la crosse et le garde-main sont aux mêmes positions que l'ancien fusil : les prises à
deux mains des clips existants tombent au même endroit. Aucun changement dans le moteur.

Changé : le soldat gagne 500 à 1 100 triangles (toujours sous le budget de 9 000) ; la mitrailleuse lourde mesure 1,38 m
au lieu de 1,20 m ; le bipied est replié le long du canon quand l'arme est tenue.

Les neuf props `warlike-military-weapon-*` gardent leurs identifiants et chemins ; ils passent en catégorie `Weapons`
et pointent leur modèle maître par `masterModel3dId`.

Position des mains : les prises existantes (`rifle-grip.mjs`) placent la crosse à 32 cm derrière la paume et la main
d'appui entre 21 et 39 cm devant, sous le garde-main. Les modèles maîtres ont été ajustés pour s'y conformer (crosses
raccourcies, garde-main du bullpup allongé) et un test de WPN.01 le vérifie ; aucune animation n'a été modifiée.
Contrôle visuel fait hors moteur (poses Idle et Aim), pas en navigateur.

## Dépendances exactes de la branche `art-3d-soldier-weapons`

- Base : `special-units`, qui contient `character-prefabs`, qui contient `warlike-military-infantry` (7 commits hors `main`).
  Ne contient pas la pile `airport`, ni VEH.01, VEH.02, VEH.03.
- Code requis : `warlike-vehicles/kit.mjs` (déjà sur `main`) et `warlike-vehicles/weapons.mjs`, **copie identique** de celui
  de `art-3d-wpn01` : toute correction d'arme doit être reportée dans les deux branches (c'est le cas à chaque commit).
- Fichiers communs modifiés par la lignée : `js/assets/catalog.js`, `js/ui/visual-asset-packs.js` (conflit d'ajout attendu
  avec la pile `airport`).
- Fichiers régénérés : `js/assets/warlike-military.js`, `warlike-military-2d.js`, `warlike-prefabs.js`, `js/core/player-modules.js`, `runtime-files.json`.
- Aucun registre refondu, aucune interface du moteur modifiée.

## Métadonnées master pour Claude 2D (`metadata.json`)

`assets/free/warlike/military/metadata.json`, schéma `warlike.master-models.v1`, décrit les **231 soldats** de la branche
(dont 175 armés) : identifiant de catalogue, SHA-256 et taille du GLB, triangles, dimensions et boîte au repos, nœuds
(os, os du visage, `Prop_Weapon`, sockets, maillages) avec parent et pivot monde, sockets avec position, rotation et
décalage local, clips avec durée, boucle et couche (`body` / `face`), matériaux, arme tenue, collider, sprites.

- Écrit par `node scripts/assets/build-warlike-military-metadata.mjs` (`--check` pour vérifier), à partir des mêmes GLB
  que `build-warlike-military.mjs`. Aucun GLB, aucun catalogue, aucun identifiant modifié.
- Pivots et dimensions sont ceux de la **pose de repos (T-pose)** : la largeur comprend les bras écartés et l'arme au bout
  du bras. Les sprites existants sont rendus en pose `Idle`, à 64 px/m.
- Un seul état : les soldats n'ont pas de variante `damaged-light` ni `damaged` ; l'usure est une palette.
- Les armes seules et l'équipement (`weapons/`, `gear/`) ne sont pas dans ce fichier.
- Vérifié par `tests/warlike-military-metadata.test.mjs`. Non vérifié en navigateur.
