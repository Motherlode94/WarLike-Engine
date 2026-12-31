# Sons RTS — tirs, explosions, voix des unités

Demande de Hardi : du son pour le tir, les explosions et les
voix des unités.

## Audit de l'existant

- **Audio Mixer** : groupes nommés, volume/mute, routage par
  Audio Source (`docs/audio-mixer.md`).
- **Spatial 3D** : Spatial Blend 0–1, Min Distance, Range,
  modèle 3D listener-relative, Doppler opt-in
  (`docs/audio-spatial-blend.md`). Pas de HRTF ni d'occlusion.
- **WarScript** : `AudioSource.PlayOneShot(clip, volume)` sur
  l'Audio Source de l'entité, groupe mixer et spatialisation
  échantillonnés au déclenchement.
- **Clips catalogue** : procéduraux existants `shot`, `laser`,
  `impact`, `hurt`, `explosion`, `step`, `vehicle`… et
  bibliothèque Kenney CC0. **Aucune voix d'unité au catalogue.**

## Livré : `RTSUnitAudio.wls`

À attacher à l'unité, à côté d'une Audio Source de scène
(visible/modifiable avant Play : spatial, range, groupe
mixer). Aucun émetteur créé au Play.

- **Tir par arme** : `weaponType` (rifle, machinegun,
  antitank, manpads, grenadier, sniper…) → `shotClip` /
  `heavyShotClip`, défaut catalogue `shot`.
- **Explosion / impact** : `explosionClip` / `impactClip`.
- **Voix** : ordre, contact, blessé, panique, à terre —
  clips configurables par réplique dans l'Inspector.
  Défauts procéduraux (`switch`/`click`/`hurt`) **signalés** :
  ce sont des bips, pas de vraies voix. Remplacer par des
  voix enregistrées importées dès qu'elles existent, sans
  toucher au code : importer le fichier sur l'Audio Source de
  l'unité, puis écrire `imported` ou le nom du fichier importé
  dans le champ voix (ex. `voiceOrderClip = ordre.wav`).
  `AudioSource.PlayOneShot` route alors vers le buffer importé
  de l'entité (même spatialisation/mixer), sans repli sur un
  bip catalogue si le buffer est absent.
- **Bornes** : intervalle minimal entre tirs, plafond de
  tirs par seconde, une voix à la fois par soldat, volumes
  par catégorie clampés 0–1. La porte voix reste fermée
  jusqu'à la fin de lecture : `max(voiceCooldown, durée
  connue du clip via AudioSource.ClipDuration, voiceMinDuration)`
  — un cooldown plus court que le clip ne superpose plus
  deux répliques.
- **Événements** : `NotifyFired`, `NotifyExplosion`,
  `NotifyOrder`, `NotifyContact`, `NotifyHurt`,
  `NotifyPanic`, `NotifyDown` — à appeler depuis combat,
  ordres et moral. Deux factions, mêmes règles.

## Raccord gameplay : `RTSUnitAudioLink.wls`

À attacher à chaque unité, à côté de `RTSUnitAudio`. Même
patron que `RTSUnitAmmoLink` : combat, ordres, moral et santé
inchangés, le lien observe leurs champs publiés et déclenche
les sons sur fronts/deltas (jamais un état continu) :

| Son | Source observée |
|---|---|
| Tir (clip selon arme) | `RTSUnitCombat.shotsFired` augmente |
| Contact | `RTSUnitCombat.hasTarget` → vrai (anti-clignotement `contactCooldown`) |
| Ordre | `RTSSoldierAI.currentOrder` change (non nul) |
| Sélection | `RTSUnitOrders.selected` → vrai |
| Impact + blessé | `RTSUnitHealth.totalDamageReceived` augmente de `hurtMinDamage` |
| Panique | `RTSUnitMorale.panicking` → vrai |
| À terre | `RTSUnitHealth.dead`, `RTSUnitIdentity.alive` tombe, ou `RTSSoldierAI.downed` |
| Explosion | `RTSSoldierAI.specialUses` augmente sur `grenade40`/`c4`/`rocket`/`manpads` |

- Chaque catégorie se désactive dans l'Inspector
  (`playShotSounds`, `playOrderVoice`, …) ; plafond de
  demandes de tir par frame (`maxShotSoundsPerFrame`) en plus
  des bornes de `RTSUnitAudio`.
- `syncWeaponType` déduit `weaponType` de
  `RTSSoldierAI.specialty` (MachineGunner → `machinegun`,
  AntiTank → `antitank`, AA → `manpads`, Grenadier, Sniper,
  sinon `rifle`).
- Panique et à-terre sont réessayées jusqu'à lecture : une
  réplique en cours ne les avale pas. Priorité : à terre >
  panique > blessé > contact > ordre.
- Prérequis santé : version gameplay de `RTSUnitHealth`
  (`totalDamageReceived`/`dead`), celle dont `RTSUnitCombat`
  dépend déjà. Sans `RTSUnitAudio`, le lien ne fait rien.
  Deux factions, mêmes règles (l'ennemi est sonorisé pareil,
  spatialisé depuis sa position).

## Recette d'écoute (Play)

1. Sur une unité des deux camps : Audio Source (Spatial
   Blend 1, modèle 3D, Range ~60, groupe mixer « Combat » si
   créé) + `RTSUnitAudio` + `RTSUnitAudioLink`.
2. Lancer le combat : tirs spatialisés qui s'atténuent en
   éloignant la caméra, voix contact à la première cible,
   impact + voix blessé sous le feu, panique si le moral
   casse, voix à terre à la mort — dans les deux camps.
3. Sélectionner une unité puis donner des ordres : accusé
   vocal, puis silence du cooldown si on répète.
4. Rafale longue / gros combat : pas de saturation
   (plafonds par frame et par seconde, une voix par soldat).
5. Grenadier/antichar : capacité spéciale = explosion ;
   mitrailleur/antichar = clip d'arme lourde si configuré.
6. Importer une voix sur l'Audio Source, mettre
   `voiceOrderClip = imported` (ou le nom du fichier) : la
   voix importée joue, et les ordres répétés attendent la fin
   du clip même avec un `voiceCooldown` court.

## Limites honnêtes

- Attache aux scènes CENDRE_01/02 toujours non faite
  (scènes non modifiées dans cette tranche) : attacher
  Audio Source + `RTSUnitAudio` + `RTSUnitAudioLink` aux
  unités dans l'Inspector, ou tranche d'attache scènes
  dédiée. Le raccord gameplay, lui, est fait et testé,
  y compris contre les scripts embarqués réels de CENDRE_01.
- Pas de vraies voix enregistrées (aucune au catalogue,
  défauts = bips procéduraux `switch`/`click`/`hurt`),
  pas de variation aléatoire de pitch, pas d'occlusion ni
  de réverbération par zone au-delà de l'existant.
- Validation d'écoute réelle par Hardi requise (navigateur).
