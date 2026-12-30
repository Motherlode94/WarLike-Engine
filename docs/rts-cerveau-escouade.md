# Cerveau d'escouade Iron Defiance

Architecture transmise par Hardi : un cerveau d'escouade
(`RTSSquadManager`) et un agent par soldat (`RTSSoldierAI`), deux
factions, mêmes règles, tout réglable dans l'Inspector. Réutilise
`RTSSquad` (identité/cartes), `RTSUnitOrders`, `RTSUnitCombat` et les
scripts P0 moral/endurance/spécialités sans les dupliquer.

## RTSSquadManager — le cerveau

À attacher à un objet d'escouade en scène (`squadKey`, `factionId`).
Membres = unités du tag `unitTag` avec même `squadKey`/faction et un
`RTSSoldierAI`.

### Les 7 ordres

| Ordre | Méthode | Comportement |
|---|---|---|
| Déplacement / Sprint | `OrderMove` / `OrderSprint` | Formation coin ; sprint = vitesse × facteur, fatigue consommée via `RTSUnitStamina` |
| Attaque / Assaut | `OrderAttackMove` | Avance en coin, combat existant engage à portée |
| Tenir la position | `OrderHoldPosition` | Formation ligne, CoverSnap + Crouch |
| Tir de suppression | `OrderSuppressArea` | Ligne à couvert ; le tir/moral passe par `RTSUnitCombat`/`RTSUnitMorale` |
| Action spéciale | `OrderSpecialAbility` | Chaque spécialiste déclenche la sienne (voir ci-dessous) |
| Secours / Évacuation | `OrderRescueAndEscort` | Rallie les civils (tag `civilianTag`), slots arrière |
| Embarquer / Garnison | `OrderBoard` | Slots au point d'embarquement (véhicule/hélico/bâtiment) |

Ancre + slots relatifs orientés vers la destination, coin en
déplacement, ligne en défense. Vitesse de l'ancre bridée par le
membre le plus lent (fatigue, portage de blessé) et **rafraîchie à
chaque boucle de commandement** pendant les ordres de déplacement :
l'épuisement en sprint (~10 s) re-bride `agent.speed` de toute
l'escouade sans nouvel ordre (`currentSpeed` publié par soldat).

### Matrice de répartition des cibles (`AllocateTargets`)

| Spécialité | Priorité 1 | Priorité 2 |
|---|---|---|
| AntiTank | Blindés | Bâtiments occupés |
| AA / AntiAir | Aéronefs | Veille (pas de gaspillage sur l'infanterie) |
| MachineGunner | Infanterie groupée, moral le plus bas | — |
| Sniper | Chefs ennemis | Spécialistes, longue portée |
| Fusilier / Chef | Infanterie la plus proche | — |

### Boucle de commandement (0,25 s, `thinkInterval`)

- **Succession du chef** : chef à terre → soldat vivant le plus
  expérimenté promu, props béret + antenne activés, choc de moral
  d'escouade (`leaderDownMoraleShock`, défaut 15). La promotion
  synchronise `RTSUnitSpecialty` (`Chef`, `canRally`) : matrice de
  cibles et capacité `rally` voient le nouveau chef. Une escouade
  sans chef désigné ne promeut personne d'office.
- **Reddition** : plus de 60 % à terre/panique et ennemi à moins de
  15 m du **centroïde des soldats** (pas du transform immobile du
  manager) → escouade `surrendered`, soldats capturables.
- **Civils escortés** : suivent l'arrière de la formation.
- Moral global publié (`squadMoralePercent`) pour le HUD.

## RTSSoldierAI — l'agent individuel

Slot de formation, CoverSnap (couvert bas dans un rayon de 3–5 m
réglable, sinon Crouch sur place), lecture fatigue/moral, capacité
spéciale contextuelle : Grenadier grenade 40 mm, Commando C4,
JTAC/Radio désignation, Génie réparation, Médecin soin, AA MANPADS,
AntiTank roquette, Chef ralliement. Recharge via `RTSUnitSpecialty`,
paramètres Animator `Crouch`/`Interact` configurables, les 10 clips
existants restent pilotés par l'Animator.

## Limites honnêtes

- Scripts opt-in attachables dans l'Inspector ; attache massive aux
  scènes CENDRE_01/02 différée (gros JSON, PR en cours).
- `OrderBoard` amène l'escouade au point d'embarquement ; l'entrée
  effective reste aux systèmes véhicule/hélicoptère/bâtiment.
- Suppression : positionnement + couvert ; l'effet moral du tir
  reste dans `RTSUnitCombat`/`RTSUnitMorale`.
- Cible assignée publiée (`assignedTargetKind/Name`) ; le tir
  effectif reste dans `RTSUnitCombat`.
- Validation visuelle Play de Hardi requise (formations, crouch,
  props de promotion).

## Recette Play

Escouade mixte (chef, AT, AA, MG, sniper, grenadier) : Move en coin,
double ordre Sprint, Hold en ligne à couvert, `AllocateTargets`
face à char + hélico + chef ennemi, SpecialAbility, tuer le chef
(promotion + choc), blesser 2/3 de l'escouade près d'un ennemi
(reddition). Refaire côté ennemi : mêmes règles.
