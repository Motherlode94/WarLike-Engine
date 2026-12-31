# Iron Defiance — sources, squelettes et animations

## Correspondances vérifiées

`scripts/check-iron-defiance-sources.mjs` relit l'inventaire des 61 sources
importées et vérifie, sur les octets réels :

- **55 correspondances GLB** : fichier présent, géométrie non vide, identifiants
  catalogue existants. Aucun doublon supprimé sur la seule base du nom ou de
  la taille ; les GLB existants restent la référence jouable.
- **6 sources à examiner**, sans correspondance GLB vérifiée :
  `shotgun-breacher`, `horror-monster`, `crawler-zombie`,
  `mutant-brute-zombie`, `walker-zombie`, `heavy-military-logistics`.
  Elles demandent inspection et conversion éventuelle avant catalogue.
  Les créatures restent séparées du RTS historique.
- Personnages : correspondances Avatar mesurées sur les 55 emplacements du
  profil `warlike.avatar.v1` (15 os requis), erreurs rapportées par modèle.
- Véhicules : clips présents et clips de pièces mobiles détectés
  (roues, rotors, tourelle, rampe, portes…) ; les véhicules sans clip mobile
  sont signalés `needsMovingPartAuthoring` pour authoring séparé par
  composant mobile, jamais une animation humanoïde sur le véhicule.

## Squelettes Tactical Pack → soldats des nations

Les soldats nations (52 joints, 19 clips) n'ont ni `CrouchWalk` ni
`TurnLeft/TurnRight`, présents dans le Tactical Pack (19 joints, 10 clips).
`js/core/tactical-nation-animations.js` retargete ces trois clips — et eux
seuls, les sept autres sont des doublons moins fidèles — vers le squelette
nation via le profil Avatar existant :

- `CrouchWalk` en boucle, `TurnLeft/TurnRight` sans boucle ;
- pose de doigts fermés ajoutée, le rig Tactical n'ayant pas de doigts ;
- aucun GLB nation modifié, aucun identifiant renommé.

Validation visuelle requise avant de déclarer prêt : chaque variante
concernée, poses CrouchWalk/Turn, arme en main, distance RTS et gros plan
mains, puis recette Play de Hardi. Les checks verts ne certifient pas le
visuel (`visualCertification: false`).
