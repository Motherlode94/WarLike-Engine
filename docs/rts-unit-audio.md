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
  toucher au code.
- **Bornes** : intervalle minimal entre tirs, plafond de
  tirs par seconde, une voix à la fois par soldat avec
  cooldown, volumes par catégorie clampés 0–1.
- **Événements** : `NotifyFired`, `NotifyExplosion`,
  `NotifyOrder`, `NotifyContact`, `NotifyHurt`,
  `NotifyPanic`, `NotifyDown` — à appeler depuis combat,
  ordres et moral. Deux factions, mêmes règles.

## Recette d'écoute (Play)

1. Audio Source sur une unité : Spatial Blend 1, modèle 3D,
   Range ~60, groupe mixer « Combat » si créé.
2. Attacher `RTSUnitAudio`, tirer : son spatialisé qui
   s'atténue en éloignant la caméra.
3. Rafale longue : pas de saturation (plafond/seconde).
4. Ordres répétés : une réplique, puis silence du cooldown.
5. Remplacer `voiceOrderClip` par un clip importé : la voix
   change sans code.

## Limites honnêtes

- Attache aux scènes CENDRE_01/02 non faite dans cette
  tranche (gros JSON, PR en cours) : script opt-in Inspector,
  branchement `NotifyFired` dans `RTSUnitCombat` à faire
  avec l'attache scènes.
- Pas de vraies voix enregistrées (aucune au catalogue),
  pas de variation aléatoire de pitch, pas d'occlusion ni
  de réverbération par zone au-delà de l'existant.
- Validation d'écoute réelle par Hardi requise (navigateur).
