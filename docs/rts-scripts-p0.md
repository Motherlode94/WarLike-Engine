# Scripts RTS — tranche P0 (demande Hardi, 2026-12-30)

Réutilisables, paramétrables Inspector, zéro valeur de scène en dur,
deux factions mêmes règles. Audit préalable : `RTSMoraleCover`
(moral/couvert simple), `RTSUnitHealth`, `RTSSquad`, production et
munitions existaient ; aucun des 14 scripts demandés n'existait.

## Livrés (P0)
- `RTSUnitMorale.wls` — chocs, suppression, panique bornée, ralliement,
  aura du chef (rôle Chef même faction), `AccuracyFactor/AcceptsOrders`.
- `RTSUnitStamina.wls` — sprint/portage/combat drainent, récupération
  différée, épuisement avec seuil de reprise, facteurs vitesse/précision.
- `RTSUnitSpecialty.wls` — spécialité + capacités (soin, réanimation,
  réparation, construction, portage, désignation, brèche, ralliement),
  niveau de maîtrise, recharge d'aptitude.
- `RTSUnitRescue.wls` — chute à terre au seuil de santé, saignement
  borné, stabilisation canalisée à portée, paramètres Animator
  `Downed/Stabilized` configurables.
- `RTSUnitCarry.wls` — ramassage (stabilisé par défaut), position
  synchronisée chaque frame au décalage Inspector, vitesse réduite,
  drain d'endurance, dépose si le porteur tombe.
- `RTSMedic.wls` — soin canalisé à portée, stabilisation puis
  réanimation canalisée, charges de trousse, `healedPercent` publié
  pour le système de santé de la scène.

Tests : `tests/rts-p0-scripts.test.mjs` (compilation + comportement
runtime par script, 7/7).

## Branchement scènes
Scripts opt-in : attacher aux unités/modèles dans l'Inspector (tout
statique éditable avant Play). L'attache massive CENDRE_01/02 suit
après fusion des PR en cours (#969/#970/#972) pour éviter conflits de
scène et refus d'envoi des gros JSON ; les copies embarquées devront
alors être synchronisées source = repo.

## Limites honnêtes
- Le système de dégâts doit appeler `RTSUnitRescue.NotifyHealthPercent`
  et appliquer `RTSMedic.healedPercent` à `RTSUnitHealth` : branchement
  combat/santé à faire avec l'attache scènes.
- Animations : paramètres Animator publiés, clips blessé/portage à
  assigner par l'auteur (lot animator #972 en cours).
- P1 (Engineer, Surrender, Civilian, Escort, SquadLeader) et P2
  (Experience, SquadRoster, Reinforcement) : tranches suivantes,
  max 4 PR actives.

## Recette Play (après attache)
Unité sous choc répété → panique puis ralliement ; sprint long →
épuisement ; blessé grave → à terre, stabilisé par un camarade,
porté au dos, réanimé par le médecin, charge consommée.
