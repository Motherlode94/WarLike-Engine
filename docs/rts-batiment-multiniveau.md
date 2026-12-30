# Bâtiment multi-niveaux occupable et destructible

Référence Hardi (2026-12-30) : bâtiment désertique à deux niveaux,
toit terrasse avec murets, escalier extérieur, cour murée, palmier.

## Audit (avant ce lot)

- Aucun système de garnison/occupation ni de bâtiment destructible
  dans le dépôt (`garrison`/`destructible` : 0 résultat).
- Existant : production par les bâtiments (#959), fiche bâtiment
  HUD, couverts bas CENDRE_01 (#956), LOS par raycast.
- Manque comblé ici : occupation par niveau + destruction par
  section, en script réutilisable.

## Script

`examples/gameplay/3d/rts/RTSMultiLevelBuilding.wls`, à attacher à
un bâtiment déjà présent dans la scène (visible/modifiable avant
Play, aucune création au lancement). Tout est Inspector :

- `levelCount` (1–5 : rez, étages, toit terrasse), `slotsPerLevel`,
  `levelHeight`, emprise, retrait des fenêtres.
- Point d'entrée/sortie (`entryOffsetX/Z`), vitesse de déplacement
  intérieur.
- Couvert par niveau : rez 0,6 / étage 0,75 / toit 0,5 par défaut.
  `CoverFactorFor(unit)` renvoie 0 hors du bâtiment ; le combat
  applique dégâts × (1 − couvert).
- `maxSectionHealth` par niveau, `ejectDamage`,
  `groundCollapseBringsAll`.

## Comportement

- `EnterBuilding(unit, level)` : refus explicites comptés
  (effondré, niveau invalide/détruit/plein, déjà dedans).
  L'unité rejoint l'entrée puis son poste en façade du niveau.
- `ExitBuilding(unit)` : retour au point d'entrée, poste libéré.
- Occupant détruit pendant l'entrée, au poste ou pendant la
  sortie : réservation libérée avant tout accès à son transform
  (booléen implicite Unity), les autres occupants continuent.
- `ApplyDamage(amount, level)` : santé de section du niveau ;
  à zéro, le niveau s'effondre, ses occupants sont éjectés à
  l'entrée (`ejectedCount`, `lastEjectDamage` publiés — dégâts à
  appliquer via la santé de scène), rez détruit = effondrement
  total si l'option est active. `integrityPercent`, `status`,
  `occupantCount/capacity` publiés pour le HUD.
- Deux factions, mêmes règles : aucune condition de faction.

## Recette Play

1. Bâtiment désertique en scène + script (3 niveaux, 4 postes).
2. Envoyer une escouade au rez, une à l'étage, une sur le toit :
   postes en façade, hauteurs distinctes, couvert publié.
3. Tirer sur le toit jusqu'à destruction : occupants éjectés,
   bâtiment debout ; détruire le rez : effondrement total.
4. Refaire côté ennemi.

## Limites honnêtes

- Attache aux scènes CENDRE_01/02 non faite dans cette tranche
  (gros JSON, refus 413 déjà rencontré ; PR en cours sur les mêmes
  zones) : script opt-in attachable dans l'Inspector.
- Pas de modèle de bâtiment désertique nouveau : utiliser un
  bâtiment catalogue existant + ce script ; la géométrie
  (fenêtres, murets, escalier) reste celle du modèle choisi.
- Déplacement intérieur en ligne droite entrée → poste (pas de
  NavMesh intérieur ni d'animation d'escalier) ; LOS fenêtres =
  couvert publié, pas de raycast par fenêtre.
- Dégâts d'éjection publiés, pas appliqués directement (santé de
  scène `RTSUnitHealth` non versionnée dans le dépôt).
- Effondrement = état logique + éjection ; pas de débris ni de
  mesh ruine automatique.
