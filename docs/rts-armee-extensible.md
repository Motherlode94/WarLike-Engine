# Armée RDC extensible — modèle d'escouade, bâtiments, IA, paliers

Directive Hardi (2026-12-29) : la faction RDC est une véritable armée
RTS. Toutes les unités existantes sont conservées ; chaque catégorie
compte plusieurs escouades distinctes de 5-6 soldats individuellement
animés, sélectionnables et identifiables ; prefabs/modèles
réutilisables, identifiants uniques, effectifs configurables dans
l'Inspector, cartes de sélection HUD, production depuis les
bâtiments. Pas de limite Alpha/Bravo : le modèle vise plusieurs
centaines d'unités, en ressources natives WarLike, modèles Realistic
Assets uniquement, armes Tactical Weapons.

Système complet visé, mêmes systèmes pour les deux factions, aucun
avantage artificiel IA par défaut :

| Bâtiment | Rôle |
|---|---|
| Caserne | escouades d'infanterie complètes |
| Usine | véhicules / blindés |
| Héliport | unités aériennes |
| Centre médical | soins / renforts |
| Dépôt logistique | ravitaillement |
| Quartier général | ressources / améliorations |

IA adverse visée : produire ses escouades, gérer économie et
bâtiments, remplacer les pertes, groupes d'assaut, défendre les
objectifs, offensives et replis, difficulté adaptable.

## Tranche 1 (livrée)

### Modèle d'escouade générique — `RTSSquad.wls`

Une escouade = une entité ancre portant `RTSSquad` : `squadKey`
unique et stable (`RDC-INF-01`, `RDC-SOU-03`, `HOSTILE-INF-02`…),
nom affiché, catégorie, `buildingType` (les 6 bâtiments ci-dessus),
faction, effectif cible Inspector. Les membres sont des unités
individuelles animées, sélectionnables une à une, rattachées par
`RTSUnitIdentity.squadKey` (+ `category`, `role` individuels ;
`squadId`/`squadName` Alpha–Delta conservés pour compatibilité).
L'ancre agrège vivants, santé moyenne, munitions (`RTSUnitAmmo` si
présent) et sélection, rafraîchie à `refreshInterval` (0,5 s), et
sélectionne l'escouade entière (`SelectSquad`) sans supprimer la
sélection individuelle au clic soldat.

Le format prefab natif du moteur est une bibliothèque utilisateur
(stockage local), pas un fichier de dépôt : les modèles d'escouades
sont donc des **modèles d'entités désactivées dans la scène + script
de production**, comme les modèles d'unités de la production par
bâtiments. L'ancre modèle porte la composition
`memberModel1..6`/`memberRole1..6` pointant sur des modèles de
soldats désactivés (Realistic Assets animés, arme Tactical Weapons
sur `Socket_Weapon`, Animator, NavMeshAgent, combat).

### Catégories d'infanterie productibles (CENDRE_01, caserne)

| Catégorie | Composition | Coût | Temps |
|---|---|---|---|
| Fusiliers | chef + 5 fusiliers | 400 cr. / 40 mun. | 20 s |
| Assaut | chef, 3 fusiliers, grenadier, éclaireur | 450 / 45 | 22 s |
| Soutien | chef, 2 mitrailleurs, 2 fusiliers, grenadier | 550 / 60 | 26 s |
| Antichar | chef, 2 antichars, 2 fusiliers, éclaireur | 600 / 70 | 28 s |
| Tireur d'élite | 2 tireurs d'élite, éclaireur, 2 fusiliers (5) | 650 / 60 | 30 s |
| Grenadier | chef, 2 grenadiers, 2 fusiliers, mitrailleur | 550 / 65 | 26 s |
| Éclaireur | 3 éclaireurs, 2 fusiliers (5) | 350 / 35 | 18 s |

Chaque catégorie a sa ligne de production (file, annulation
remboursée, ralliement en formation) et son préfixe de clé numéroté
sans limite (`RDC-INF-02`, `RDC-SOU-01`, …). Plusieurs escouades
distinctes par catégorie sont donc productibles ; les escouades déjà
en scène sont conservées et rattachées sans déplacement :
CENDRE_01 `RDC-INF-01` (7 soldats existants, effectif cible 7) et
`HOSTILE-INF-01` ; CENDRE_02 `RDC-INF-01` Alpha (6),
`RDC-INF-02` Bravo (5), `HOSTILE-INF-01` (7).

**Médecin** : aucun comportement de soin ni asset dédié n'existe
encore (`RTSUnitHealth.Heal` existe, sans script médecin) — pas de
faux médecin en tranche 1 ; il arrive avec le Centre médical
(tranche 2), l'éclaireur couvre le rôle léger dès maintenant.

### Cartes de sélection HUD Canvas

Pool de 8 cartes présentes dans la scène (panneau « Cartes
escouades » sous le HUD Tactique, CENDRE_01 et CENDRE_02), aucune
création de HUD au Play. Chaque carte affiche nom, catégorie,
vivants/cible et barre de santé moyenne (variables
`squadCard<slot>Label/Health` publiées par `RTSSquad`) ; clic =
sélection de l'escouade entière (`RTSSquadCards.SelectCard`, onClick
natif). Les escouades produites reçoivent un emplacement libre du
pool (`AllocateCardSlot`) ; pool plein = escouade sans carte mais
sélectionnable au clic — agrandir le pool dans la scène (cartes +
`poolSize` Inspector) pour en montrer plus.

### Production d'escouade complète

`RTSBuildingProduction` gagne le mode `produceSquad` : un ordre
produit l'escouade entière (copie de l'ancre numérotée, chaque
membre copié en formation à la sortie, identité/catégorie/rôle
posés, ralliement en formation, carte HUD activée). Coût, temps,
file, annulation (intégrale en attente, prorata en cours) et
remboursement sont ceux de la ligne, réglés pour l'escouade.
Usine et Héliport gardent leur production unitaire ; le même mode
s'applique à leurs modèles (effectif 1..6) quand les lots véhicules
(CENDRE_02) et aérien seront branchés — coordination avec le lot
véhicules en cours, aucun écrasement.

La caserne ennemie produit ses escouades complètes
(`HOSTILE-INF-02`, …) en automatique, remplacement des pertes borné
par `autoMaxAlive` (12, garde-fou de comportement, pas d'économie).

### Économie IA alignée (écart constaté et corrigé)

Écart avant tranche 1 : joueur 2500 cr. / 500 munitions de départ,
revenu QG des communications +25 cr./5 s (5 cr./s) ; IA budget
propre 300 cr. / 60 munitions, +2 cr./s, aucun revenu de munitions —
l'IA était désavantagée et plafonnée à 6 unités produites, pas
avantagée, mais l'économie n'était pas commune. Alignement fait en
tranche 1 (valeurs Inspector de la caserne ennemie, testé) : départ
2500/500, revenu 5 cr./s, mêmes coûts/temps d'escouade que le
joueur. Limite honnête : le revenu IA est forfaitaire alors que
celui du joueur dépend du QG en vie ; le rattacher aux bâtiments IA
(Centre médical, Dépôt, QG des deux factions) est la tranche 2.

## Palier 50 — mesures réelles (Node, pas navigateur)

Méthode reproductible : `node scripts/bench-rts-squads.mjs --units 50`
(120 frames logiques dt=0,05 s après chauffe, vrai runtime WarScript
+ vrai NavMeshAgent, 50 soldats RDC animés en 10 escouades de 5,
ordre de marche, agrégation `RTSSquad`). Machine : VM de
développement, Node v24.22.1, 2026-12-29. Trois exécutions :

| Mesure | Valeur |
|---|---|
| Frame logique médiane | 12,1 – 13,3 ms |
| Frame logique p95 | 48,8 – 62,2 ms |
| Frame logique max | 71 – 169 ms |
| Entités simulées | 160 (50 soldats + 50 armes + 50 marqueurs + 10 ancres) |
| Draw calls estimés | 100 (50 soldats + 50 armes, marqueurs masqués) |
| Mémoire process RSS | ~236 Mo avant → ~281-288 Mo après |
| Agrégation escouades | 50/50 vivants comptés |

Lecture honnête : la logique seule (scripts soldats + combat +
NavMesh + escouades) coûte déjà ~0,25 ms/unité/frame en médiane sur
cette VM, avec des pics p95 élevés — 50 unités tiennent en logique
Node, mais ce n'est **pas** une certification FPS : skinning CPU,
pose Animator complète, rendu GPU et draw calls réels restent à
mesurer dans le navigateur avec la scène réelle
(`scripts/perf-rts-combined.mjs`, `benchmark-crowd-animation.mjs`
pour la pose CPU). Aucun chiffre navigateur n'est inventé ici.

## Paliers 100 / 150 / 200 / 300 — plan

Même bench (`--units 100|150|200|300`), puis certification
navigateur à chaque palier avant de le déclarer tenu. Critères
d'optimisation, natif d'abord :

1. **Logique** : étaler les rafraîchissements (`RTSSquad`
   0,5 s déjà ; scan de cible combat et couvert à throttler par
   escouade plutôt que par soldat), ordres de groupe natifs
   (`Navigation.PreviewGroupDestination`) plutôt que N destinations.
2. **Animation** : crowd animation natif (échantillonnage de pose
   partagé, phases décalées — `benchmark-crowd-animation.mjs`),
   réduction de fréquence Animator hors écran / à distance.
3. **Rendu** : culling, LOD et instancing natifs du moteur quand ils
   couvrent les soldats skinnés ; à défaut, imposteurs à distance.
   Draw calls estimés actuels : 2/unité (soldat + arme) — le poste
   à réduire en premier au-delà de 150.
4. **Navigation** : path requests groupées par escouade, formation
   locale sans repath individuel.
5. **Mémoire/scène** : les modèles embarquent leurs scripts par
   soldat (format de scène actuel) ; ne pas multiplier les modèles
   en scène au-delà des catégories, produire par copie.

Seuil de décision par palier : frame logique médiane + rendu
navigateur mesurés, pas extrapolés ; si un palier échoue, optimiser
le poste dominant mesuré avant de passer au suivant.

## Tranches suivantes

- **Tranche 2 — bâtiments et économie commune** : Centre médical
  (soins, médecin productible, renforts d'escouade), Dépôt
  logistique (ravitaillement munitions/carburant), Quartier général
  (ressources, améliorations), mêmes bâtiments et même économie
  pour l'IA (revenu rattaché aux bâtiments, plus de forfait),
  usine/héliport en mode escouade (blindés, aérien) après le lot
  véhicules CENDRE_02. Tests : économie deux factions, production
  IA, soins/ravitaillement réels.
- **Tranche 3 — IA adverse** : production et remplacement des
  pertes par catégorie, groupes d'assaut, défense d'objectifs,
  offensives et replis, difficulté adaptable (paramètres Inspector :
  délais de réaction, agressivité, plafonds — jamais de ressources
  gratuites par défaut). Tests : production IA sous pertes,
  difficulté mesurée en simulation.
- **Tranches perf** : paliers 100/150/200/300 ci-dessus, un par un,
  certification navigateur à chaque palier.
