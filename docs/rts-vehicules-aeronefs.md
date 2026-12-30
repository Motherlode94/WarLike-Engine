# Véhicules et aéronefs RTS — roster et contrôle

## Audit (2026-12-30)

Le catalogue est déjà riche, aucun GLB nouveau dans cette tranche :

- **Blindés MIL.02 (14)** : chars léger/moyen/lourd/principal,
  chasseur de chars, VCI chenillé/roues, APC chenillé/roues,
  amphibie, reconnaissance, commandement, dépannage, génie.
  Pièces indépendantes, sockets (Driver/Commander/Gunner/Muzzle…),
  clips Drive/TurretSweep/GunElevate/Fire/RampOpen, LOD 0/1/2,
  épaves, palettes factions. `docs/warlike-military-vehicles.md`.
- **Terrestres MIL.03 (12)** : jeep, tactique léger, moto, quad,
  camions transport/citerne/ravitaillement/atelier, ambulance,
  jeep blindée, pickup armé, MRAP. Clips Steer/DoorsOpen…
- **Expansion VEH.11 (15)** : poseur de pont, déminage, mortier,
  antiaérien, lance-roquettes, antichar, balistique, radar,
  poste de commandement, porte-char, buggy, articulé,
  aéroglisseur, **hélicoptère éclaireur, convertible tiltrotor**.
- **Aéronefs** : transport, attaque, chasseur, cargo, drone reco
  (`warlike-aircraft-*`, `docs/warlike-military-air-naval.md`).
- Déjà branchés CENDRE : production usine 4x4 / héliport transport
  (#959), véhicules déplaçables (#960, `RTSVehicleController`),
  hélicoptère de transport (#964, `RTSHelicopterController`),
  drone opérateur (#974 en cours).

Manque comblé ici : le **roster gameplay** (quel type, produit où,
coût/temps/capacité/armement) et le **contrôle des aéronefs**
au-delà du transport.

## Scripts

- `RTSVehicleType.wls` — à attacher au modèle en scène (visible
  avant Play). `ApplyPreset(typeId)` remplit catégorie, bâtiment
  (`factory`/`heliport`/`airfield`), coût crédits/munitions, temps,
  capacité, vitesse, blindage, santé, portée/dégâts d'arme,
  détection. Tout reste réglable Inspector. Roster : tactique
  léger, MRAP, camions, ambulance, radar, APC/VCI roues et
  chenillé, char léger, char principal, reconnaissance, génie,
  antiaérien, lance-roquettes, hélicoptères transport/éclaireur/
  attaque, tiltrotor, chasseur. Identifiants catalogue réels
  (`warlike-vehicle-*`, `warlike-military-expansion-*`,
  `warlike-aircraft-*`).
- `RTSAircraftController.wls` — `aircraftKind` 0 rotatif
  (attaque/éclaireur, stationnaire), 1 tiltrotor (nacelles publiées
  à l'Animator), 2 voilure fixe (vol avant permanent, virages
  bornés, patrouille circulaire, pose refusée sans piste).
  Décollage, déplacement à altitude au-dessus du sol réel
  (`Navigation.GroundHeight`), carburant + retour base sous seuil,
  ordres publics `TakeOff/OrderMove/OrderLand/ReturnHome` pour le
  joueur comme pour l'IA. Deux factions, mêmes règles.

Production : l'usine produit les types `factory`, l'héliport les
`rotary`/`tiltrotor`, l'aérodrome (à placer en scène) les
`fixed-wing` ; `RTSBuildingProduction` lit coût/temps/capacité du
type. L'attache massive aux scènes CENDRE_01/02 n'est pas faite
dans cette tranche (gros JSON, refus 413 déjà rencontré, PR en
cours) : scripts opt-in attachables dans l'Inspector.

## Recette Play

Placer un char principal + `RTSVehicleType` (typeId
`main-battle-tank`) et un hélicoptère d'attaque +
`RTSVehicleType` (`attack-helicopter`) + `RTSAircraftController`
(kind 0) : vérifier champs production, décollage, ordre de
déplacement, stationnaire, retour base et pose. Chasseur kind 2 :
décollage, patrouille sans jamais s'arrêter, pose refusée.
Refaire côté ennemi : mêmes règles.

## Limites

- Pas de tir d'aéronef dans ce contrôleur (portée/dégâts décrits
  dans le type ; le tir réutilise `RTSUnitCombat`).
- Voilure fixe sans piste ni train animé par script ; pas de
  pitch/roll visuel, pas d'évitement en croisière.
- LOD/collider catalogue toujours non appliqués par le moteur.
- Validation visuelle Play de Hardi requise (silhouettes, rotors,
  nacelles tiltrotor).
