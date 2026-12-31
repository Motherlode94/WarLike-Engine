# Escouades Iron Defiance — 9 types, secours actifs (étape 2, tranche A)

Configuration réutilisable prête à attacher, deux factions mêmes
règles, aucun prototype DA, **scènes CENDRE_01/02 non modifiées**
dans cette tranche (attache en scène = tranche séparée). S'appuie
sur les scripts fusionnés : P0 moral/endurance/spécialité/secours/
portage/médecin (#973) et cerveau d'escouade `RTSSquadManager` +
`RTSSoldierAI` (#978). Variantes personnages catalogue sans
prototypes (#981) : l'équipement absent du catalogue reste listé
dans `missingEquipment`, jamais simulé par un bloc.

## Le preset : `RTSSquadPreset.wls`

À attacher à **chaque modèle de membre** (modèles désactivés de
`RTSSquad.memberModel1..6`, copiés par `RTSBuildingProduction`),
aux côtés de `RTSUnitIdentity`, `RTSUnitSpecialty`,
`RTSSoldierAI`, `RTSUnitMorale`, `RTSUnitStamina`,
`RTSUnitRescue`, `RTSUnitCarry` et `RTSMedic` (slot médecin).
Réglages Inspector : `squadType` (0-8), `slotIndex` (1-6),
`speedFactor`, seuils secours/portage/médecin et noms des
paramètres Animator. Au `Start` (copies de production incluses) ou
via `Apply()`, il pose rôle, catégorie, spécialité, capacités,
expérience, vitesse et paramètres d'animation. Il ne touche ni à
la faction, ni à la position, ni à la santé. Un script du lot
absent est signalé dans `missingComponents` (`configured=false`) :
pas de faux « configuré ».

Ancre d'escouade (à poser en scène, tranche scènes) : `RTSSquad`
(`category` ci-dessous, `buildingType=Caserne`, `targetSize=6`,
`memberRole1..6` = rôles du tableau) + `RTSSquadManager`
(même `squadKey`/`factionId` que les membres). Mêmes valeurs pour
la faction ennemie, seule la `factionId` change.

## Les 9 types (6 soldats, slot 1 chef, slot 6 médecin)

| # | Type | Catégorie | Slots 2-5 | Modèles catalogue des spécialistes |
|---|---|---|---|---|
| 0 | Infanterie | Fusiliers | 4 fusiliers | chef `squad-leader`, reste fantassin moderne |
| 1 | Assaut | Assaut | fusilier, fusilier, grenadier, fusilier | grenadier `grenadier-breacher` |
| 2 | Soutien/MG | Soutien | 2 mitrailleurs, 2 fusiliers | fantassin moderne (pas de variante MG) |
| 3 | Antichar | Antichar | 2 antichars, 2 fusiliers | fantassin moderne (pas de variante AT) |
| 4 | AA MANPADS | AA MANPADS | 2 antiaériens, 2 fusiliers | `anti-air-manpads` |
| 5 | Grenadier | Grenadier | 2 grenadiers, fusilier, mitrailleur | `grenadier-breacher` |
| 6 | Sniper | Tireur d'élite | 2 tireurs d'élite, éclaireur, fusilier | fantassin moderne (pas de variante sniper) |
| 7 | JTAC/radio | JTAC | JTAC, radio, 2 fusiliers | `radio-jtac-operator` |
| 8 | Commando | Commando | 3 commandos, grenadier | `commando` |

`catalogModelId` (lecture, posé par le preset) donne l'identifiant
complet, ex. `warlike-tactical-anti-air-manpads-soldier`. Pour MG,
antichar, sniper et médecin, aucune variante dédiée n'existe au
catalogue : modèle fantassin moderne + arme catalogue Tactical
Weapons à attacher en scène sur `Socket_Weapon` (tranche scènes) ;
l'équipement absent du catalogue (sac radio, NVG, tube de
rechange…) reste documenté dans `missingEquipment` des recettes,
non montré.

## Spécialités, capacités, animations

Codes spécialité lus par la matrice de cibles du manager :
`Chef` (ralliement), `Fusilier`, `MachineGunner` (infanterie
groupée), `AntiTank` (blindés), `AA` (aéronefs, sinon veille),
`Grenadier`, `Sniper` (chefs/spécialistes), `Eclaireur`, `JTAC` /
`Radio` (désignation), `Commando` (brèche), `Medic`
(soin/réanimation). Capacité spéciale (`OrderSpecialAbility`) :
`rally`, `suppress` (MG, nouveau), `rocket`, `manpads`,
`grenade40`, `precision` (sniper, nouveau), `designate`, `c4`,
`heal`.

Animations raccordées par les **paramètres Animator existants**
(noms Inspector du preset, clips assignés par l'auteur en scène,
aucun clip inventé) : `Crouch`/`Interact` (cerveau d'escouade ;
postes MG/antichar/sniper/éclaireur accroupis d'emblée),
`Downed`/`Stabilized` (secours), `Carrying`/`Carried` (portage),
`Healing` (médecin). `animationProfile` (lecture) résume le
raccord par rôle, ex. `mg-crouch-suppress`, `manpads-shoulder`,
`sniper-crouch-precision`, `medic-healing`.

## Secours / portage / médecin actifs

Chaque escouade embarque son médecin (slot 6, `canHeal` +
`canRevive`, trousse 6 charges, réanimation à 35 %). Tous les
membres portent `RTSUnitRescue` (chute à terre ≤ 15 %, saignement
90 s, stabilisation 6 s à 2,5 m) et `RTSUnitCarry` ; le portage
est réservé aux rôles légers (chef, fusiliers, grenadier,
éclaireur, JTAC/radio, commando, médecin) — MG, antichar, AA et
sniper gardent leur poste (`canCarryWounded=false`). Tous les
seuils sont Inspector sur le preset et recopiés sur les scripts
P0 à l'application. Interrupteurs `rescueEnabled` /
`carryEnabled` / `medicEnabled` pour désactiver un volet sans
détacher de script.

## Limites honnêtes

- Aucune attache en scène dans cette tranche : CENDRE_01/02
  inchangées, la recette Play complète suit la tranche scènes.
- Le preset configure les scripts présents, il ne peut pas en
  attacher : le lot complet doit être posé sur les modèles en
  scène (signalé par `missingComponents` sinon).
- Pas de variante catalogue MG/antichar/sniper/médecin : modèle
  fantassin + arme catalogue en scène, équipement absent du
  catalogue non montré (`missingEquipment`).
- Les effets des capacités `suppress`/`precision` (et des autres)
  restent ceux du cerveau d'escouade : déclenchement + recharge +
  `Interact` ; dégâts/suppression réels = systèmes de combat.
- `RTSMedic.healedPercent` et
  `RTSUnitRescue.NotifyHealthPercent` restent à brancher au
  système de santé/dégâts lors de l'attache en scène (limite P0
  déjà documentée).

## Recette

Tests automatisés : `tests/rts-squad-presets.test.mjs` — 9 types
× 6 slots × 2 factions (rôles, capacités, paramètres Animator,
modèles catalogue), secours réel (médecin faction 1 stabilise et
réanime, charge consommée), portage réel (refus non stabilisé
puis ramassage), script manquant signalé.

Recette Play (après tranche scènes) : produire chaque type depuis
la caserne des deux factions ; vérifier chef en pointe, postes
accroupis MG/antichar/sniper, AA en veille sans aéronef ; blesser
gravement un fusilier → à terre, stabilisé par un camarade, porté
au dos par un rôle léger, réanimé par le médecin du slot 6 ;
ordre capacité spéciale → chaque spécialiste déclenche la sienne
avec le clip `Interact`.
