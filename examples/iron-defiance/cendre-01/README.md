# Iron Defiance — CENDRE_01, prototype RTS jouable

Exemple dérivé de la scène `CENDRE_01` de Hardi (aucune unité ni aucun
bâtiment retiré) : une force ennemie y est placée en face de ses unités,
les deux camps tirent à vue, et les ordres de déplacement se visualisent
avant d'être confirmés. Les scripts ajoutés sont **réutilisables dans les
autres scènes Iron Defiance** : tous leurs réglages sont des paramètres
Inspector, la scène ne fait que les régler.

> **Ordre de fusion : PR #946 (REALISTIC.FIX.FACING) d'abord.** Cette
> branche est basée sur `main` ; les orientations et le `LookRotation` des
> scripts supposent la convention corrigée par #946 (avant local +Z,
> aucune compensation 180°).

## Effectifs

| Camp | Nation / faction | Unités | Faction | Comportement |
|---|---|---:|---:|---|
| Joueur | RD Congo (modèle animé Realistic Assets) | **7** | 0 | avance au contact, tire à vue |
| Ennemi | Hostile Commando (faction animée Realistic Assets) | **7** | 1 | avance au contact, tire à vue |

Total : **14 unités actives** (le template « Modèle · Soldat RD Congo »
désactivé de la scène d'origine est conservé, hors effectif).

Pourquoi Hostile Commando : c'est la faction adverse déjà présente au
catalogue Realistic Assets (modèle animé, même contrôleur soldat que la
RD Congo, silhouette distincte) — aucune nation réelle n'est désignée
comme ennemie par défaut, et aucun nouvel asset n'est créé. Les 7 ennemis
reprennent les rôles des 7 RD Congo (fusiliers, mitrailleur, antichar,
tireur d'élite, grenadier), placés en formation miroir à ~60 m à l'ouest,
face à l'est ; les RD Congo gardent leurs positions et leur orientation
d'origine (face à l'ouest). Zone neutre entre les camps : hors détection (32 m) au spawn,
le contact vient de l'avance, pas du placement. Chaque unité a NavMeshAgent (`updateRotation`), graphe Animator
soldat et `adaptiveMotion3d: true` (#945).

## Ouvrir et jouer

1. Importer `warlike-scene.json` (ce dossier) dans l'éditeur — c'est le
   format d'export/import de scène habituel, GLB du catalogue référencés.
2. Play : caméra stratégie reculée (zoom 48, pivot entre les camps) ;
   l'ennemi avance à travers la zone neutre et ses lignes de couvert.
3. Sélectionner des unités (clic / rectangle, comme avant) : un anneau au
   sol les marque.
4. **Clic droit maintenu** sur le sol : fantômes de destination (vert =
   place atteignable, rouge = refusée), anneaux pointillés, lignes de
   trajet et flèche de facing d'arrivée. **Glisser** oriente la formation.
   **Relâcher** confirme exactement le plan montré ; **Échap** annule.

## Scripts ajoutés (réutilisables)

Ils vivent dans `examples/gameplay/3d/rts/` et sont embarqués dans la
scène. Pour une autre scène : attacher `RTSUnitCombat` à chaque unité
(les deux camps, le camp est lu sur `RTSUnitIdentity.factionId`) et
`RTSOrderPreview` au manager d'ordres **à la place de**
`RTSPointerOrders` (sinon double ordre au clic droit — dans cet exemple,
les deux `RTSPointerOrders` d'origine sont désactivés, pas supprimés).

### `RTSUnitCombat.wls` — tir à vue

Hitscan réel : animation de tir (`RTSUnitAnimation.Fire`, trigger
`shoot`) + dégâts via `RTSUnitHealth.TakeDamage` (santé, seuils et mort
existants). Ligne de vue par `Physics.RaycastAll` œil → torse : un
bâtiment, un décor de couvert ou le terrain entre les deux bloque le tir.
Aucun projectile n'est simulé (le moteur n'en a pas de générique) ; pas
de grenade ni de rechargement automatique.

**Sous le feu, les unités des deux camps se repositionnent** au lieu de
rester statiques : après un impact, l'unité rejoint un point de couvert
proche (décor tagué `Cover`, postée derrière, vue de l'ennemi bloquée de
préférence) ou, à défaut, effectue un strafe latéral déterministe, tout
en continuant de tirer et en gardant le facing vers la cible
(`updateRotation` coupé pendant le trajet, restauré à l'arrivée). À
couvert, elle ressort après `coverHoldTime` pour retrouver une ligne de
tir. Le déplacement passe par le NavMeshAgent (contournement des
obstacles, pas de traversée de mur), le cooldown et le rayon d'ancrage
évitent le jitter et la dérive. Un **ordre explicite du joueur**
(formation/déplacement) interrompt le repositionnement autonome et
n'est jamais annulé par le tir.

**Avance comparable des deux camps** (régression 2026-12-29 : « mes
unités n'avancent pas comme celles des enemy »). Mesuré en simulation
7 contre 7 aux positions réelles, 10 s : avant, avance nette moyenne
joueur 2,5 m contre 3,9 m ennemi, distance parcourue 4,1 m contre
9,2 m — le joueur avait `chaseTarget: false`, se figeait dès le premier
contact à portée (`stopToFire`) et ne bougeait qu'en repositionnement,
pendant que l'ennemi chassait et parcourait la distance jusqu'à ses
couverts. Après : `chaseTarget: true` des deux camps et avance jusqu'à
`preferredRange` (14 m) en tirant — avance nette 5,4 m contre 7,8 m,
parcouru 9,3 m contre 13,9 m, repositionnements 16 contre 15. Un ordre
explicite du joueur reste prioritaire sur l'avance autonome. Les
références de scripts des ennemis (identity/health/stance/orders,
marque de sélection), copiées depuis le camp joueur, pointent désormais
sur leur propre entité.

**Décors de couvert de CENDRE_01** : 11 décors éditables dans la scène
(murs de couverture au centre, sacs de sable devant chaque camp, caisses
sur les flancs), disposés symétriquement entre les deux camps, colliders
actifs (blocage ligne de vue et NavMesh), tag `Cover`. Les déplacer ou
en ajouter dans l'éditeur suffit : le script les découvre par le tag.

| Paramètre Inspector | Défaut | Rôle |
|---|---:|---|
| `unitTag` | `RTSUnit` | tag des cibles potentielles |
| `detectionRange` | 32 m | repérage d'un ennemi |
| `attackRange` | 24 m | portée de tir |
| `scanInterval` | 0,25 s | rythme de recherche de cible |
| `attackDamage` | 8 | dégâts par tir |
| `fireInterval` | 0,9 s | cadence |
| `requireLineOfSight` | vrai | exiger une vue dégagée |
| `eyeHeight` / `aimHeight` | 1,5 / 1,4 m | hauteurs du raycast de vue |
| `unitsBlockSight` | faux | les unités bloquent-elles la vue |
| `chaseTarget` | faux | avancer vers l'ennemi jusqu'à la portée préférée (vrai pour les deux camps ici) |
| `preferredRange` | 0 (= 75 % de `attackRange`) | distance d'engagement préférée, 14 m ici : l'unité avance jusque-là même déjà à portée de tir, en tirant |
| `stopToFire` | vrai | s'arrêter pour tirer une fois la portée préférée atteinte |
| `turnSpeed` | 360 °/s | rotation vers la cible |
| `repositionUnderFire` | vrai | se repositionner sous le feu (deux camps) |
| `repositionDistance` | 3,5 m | amplitude du strafe latéral |
| `underFireDelay` | 0,5 s | délai après un impact avant de bouger |
| `repositionCooldown` | 2,5 s | intervalle minimal entre repositionnements |
| `preferCover` / `coverTag` | vrai / `Cover` | préférer un décor de couvert tagué |
| `coverSearchRange` / `coverStandOff` | 12 / 1,8 m | rayon de recherche / recul derrière le couvert |
| `coverHoldTime` | 1,8 s | temps à couvert avant de ressortir tirer |
| `anchorRadius` | 9 m | rayon maximal autour du point d'engagement |

État lisible dans l'Inspector : `hasTarget`, `targetDistance`,
`lineOfSightClear`, `shotsFired`.

### `RTSOrderPreview.wls` — visualisation des ordres

Branche le clic droit sur le système moteur FP.04
(`docs/ghost-preview.md`) : fantômes de formation, anneaux, lignes de
trajet, flèche de facing, confirmation exacte du plan montré. Anneaux de
sélection via `Markers.Rings`.

| Paramètre Inspector | Défaut | Rôle |
|---|---:|---|
| `unitTag` | `RTSUnit` | tag des unités déplaçables |
| `mouseButton` | 1 (droit) | bouton d'ordre |
| `groundLayer` | `Ground` | layer du sol cliquable |
| `maxDistance` | 1000 m | raycast souris |
| `formationShape` | `grid` | `grid`, `line`, `column`, `wedge` |
| `formationSpacing` | 2,5 m | espacement de formation |
| `dragOrientThreshold` | 1,5 m | glissement minimal pour orienter |
| `showSelectionRings` | vrai | anneaux sous les sélectionnés |
| `selectionRingColor` | `#5ec8ff` | couleur des anneaux |
| `ringRefreshInterval` | 0,25 s | rafraîchissement des anneaux |

### `RTSTacticalHudController.wls` — HUD tactique dans la scène

Décision de Hardi : le HUD va directement dans CENDRE_01, visible et
modifiable dans la scène avant Play ; les scripts ne font que mettre à
jour les informations. Les entités Canvas du preset moteur sont
enregistrées dans `warlike-scene.json` (entité « HUD Tactique » sous UI,
escouade à droite de la mini-carte bas-gauche, munitions/ordres bas-droite, objectif sous la Barre du haut ancrée en haut, cadre de sélection inactif au repos) et éditables dans l'Inspector.
`RTSTacticalHudController.wls` est attaché à ce Canvas (`groupOrders`
réglé sur le manager d'ordres) : il publie `selectedId` et `ammo` à
chaque image, écoute les boutons d'ordres (`hud:order:advance|hold|fallback`
→ Avancer / Tenir / Repli sur la sélection) et pousse les alertes dans la
file moteur (`Hud.Alert`). Sans sélection, le HUD affiche « Aucune
sélection ». Paramètres Inspector : `selectionKey`, `ammoKey`, `unitTag`,
`orderDistance`. L'ancien « HUD Canvas » de la scène est conservé tel quel.

### `RTSBuildingProduction.wls` — production par les bâtiments

Constat Hardi (2026-12-29) : « les bâtiments ne créent pas encore des
unités comme ils sont censés le faire ». Audit : l'économie
(`RTSGameManager` crédits/munitions), la fiche bâtiment Canvas et un
`CommandTower` embarqué dans la scène existaient, mais le modèle de
recrue ne portait pas `RTSUnitCombat` (recrues incapables de tirer),
il n'y avait ni Caserne ni Usine, l'Héliport ne produisait rien, pas
d'annulation/remboursement ni de production ennemie.

Le même script réutilisable sert les trois types, tout est réglable
dans l'Inspector (modèle d'unité, point d'apparition, point de
ralliement, faction, coût crédits/munitions, temps de production,
taille de file, signaux Canvas) :

| Bâtiment | Produit | Coût | Temps | File |
|---|---|---:|---:|---:|
| Caserne | Recrue infanterie (armée, tire à vue) | 100 cr. + 10 mun. | 5 s | 5 |
| Usine | 4x4 tactique léger Realistic Assets (déplaçable/ordonnable) | 300 cr. + 20 mun. | 12 s | 3 |
| Héliport | Hélicoptère de transport (déplaçable/ordonnable) | 500 cr. + 30 mun. | 18 s | 2 |
| Caserne ennemie | Renfort Hostile, production IA automatique sur budget propre | 100 cr. + 10 mun. | 8 s | 3 |

Panneau **Production** natif dans le Canvas (visible/modifiable avant
Play) : boutons Produire/Annuler par type, branchés en `onClick` et en
signaux `hud:produce:*` ; progression, file et statut publiés dans les
variables `production*Progress/Queue/Status` et synchronisés sur la
fiche bâtiment. Annulation : élément en attente remboursé
intégralement, unité en cours remboursée au prorata du temps restant.
Refus sans ressources : rien en file, rien déduit. L'unité produite
apparaît au point de sortie puis rejoint le point de ralliement.

Source des unités produites : **Realistic Assets uniquement**
(soldats nations/factions animés au contrôleur, `light-tactical-4x4`,
`transport-helicopter`, bâtiments `military-barracks`/`vehicle-hangar`) ;
seules les armes viennent de Tactical Weapons via `Socket_Weapon`.
Entrées statiques/non raccordées, honnêtement : les GLB véhicule et
hélicoptère Realistic Assets sont statiques (pas d'animations
mécaniques/rotors raccordées au contrôleur) et leur orientation
catalogue n'est pas encore lue par le moteur.

Limite honnête : véhicule et hélicoptère produits sont déplaçables et
ordonnables (NavMeshAgent + ordres) ; le pilotage direct et le vol
dépendent du lot véhicules/hélicoptères de CENDRE_02. Application à
CENDRE_02 à faire après fusion de sa première tranche (#957).

## Notes

- La scène complète fait ~3,1 Mo (format d'import, scripts embarqués par
  unité comme dans l'original) ; elle est commitée telle quelle pour être
  importable sans étape de génération. L'identifiant de projet d'origine
  est remplacé par `iron-defiance-cendre-01-exemple` ; aucun e-mail, URL
  ni secret n'y figure (vérifié par test).
- Gameplay dans les scripts du projet, outils génériques du moteur
  réutilisés (FP.04, Markers, raycast, santé) : aucun code moteur modifié,
  aucun nouveau genre (WL-ENGINE-001 / WL-SCOPE-001).
- Armes : chaque unité des deux camps porte une arme Tactical Weapons
  sur son propre `Socket_Weapon` (Bone Socket, poignée calée par le
  prefab, `offset`/`rotationOffset`/deuxième main réglables dans
  l'Inspector). Régression corrigée le 2026-12-29 : les armes ennemies
  copiées depuis le camp joueur visaient encore le socket des soldats
  RD Congo (`socket3d.targetId` non remappé), d'où des ennemis sans
  arme visible et des armes superposées côté joueur.
- Test : `tests/cendre01-exemple.test.mjs` (effectifs, factions,
  orientations face à face, armes des deux camps attachées à leur
  porteur, scripts branchés et compilés, paramètres exposés, cohérence
  des copies de la scène).
- Reste à valider en Play par Hardi après fusion de #946 : tir effectif
  des deux camps, blocage par un bâtiment, aperçu de formation au clic
  droit maintenu.

## Armée RDC extensible (tranche 1)

Les 7 soldats RDC existants forment l'escouade `RDC-INF-01` (Alpha),
les 7 Hostile `HOSTILE-INF-01`, sans déplacement. La caserne produit
des **escouades complètes** de 5-6 soldats par catégorie (Fusiliers,
Assaut, Soutien, Antichar, Tireur d'élite, Grenadier, Éclaireur),
clé numérotée sans limite (`RDC-SOU-01`, …), carte de sélection HUD
activée dans le pool de 8 cartes en scène (clic = escouade entière).
La caserne ennemie produit ses escouades sur économie alignée sur le
joueur (2500 cr./500 mun., +5 cr./s). Modèle, coûts, palier 50
mesuré et plan complet (bâtiments, IA, paliers 100-300) :
`docs/rts-armee-extensible.md`. Test : `tests/rts-armee-rdc.test.mjs`.
