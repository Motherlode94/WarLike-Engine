# REALISTIC.FIX.FACING — les unités avançaient en regardant vers l'arrière

## Symptôme

Scène Iron Defiance `CENDRE_01` (fournie par le propriétaire) : les 8 soldats
(7 placés + 1 template, modèle Realistic Assets
`warlike-meshy-characters-nations-drc-soldier-drc-soldier-animated`,
NavMeshAgent `updateRotation: true`, ordres RTS par `SetDestination`)
avançaient en regardant vers l'arrière. Aucune compensation de 180° dans la
scène : parents à rotation 0, sockets d'arme à `rotationOffset: [0,0,0]`,
aucun paramètre d'angle persisté. La scène n'est pas la cause.

## Cause racine

Convention du moteur : les modèles regardent vers leur **+Z local** et le
rendu tourne le lacet dans le sens horaire (`rotationQuaternion3d` négation
de Y) : rotation 0 → +Z, 90 → −X, −90 → +X, 180 → −Z. L'avant rendu vaut
`(−sin θ, cos θ)`.

Trois familles de producteurs de cap coexistaient :

1. **Correcte** : Animator (`moveX/moveY`, gait PR #944), `facingVector3d`,
   caméra, sockets, IK. Le calcul local de `moveX/moveY` n'a aucun signe
   inversé ; il rendait le défaut plus visible (horloge de foulée inversée
   sous un corps déjà de dos).
2. **Miroir gauche/droite** : NavMeshAgent, cap d'arrivée de formation,
   `playerFacing3d`, WarScript (`transform.forward`, `LookRotation`,
   `eulerAngles.y`). Formule Unity `atan2(dx, dz)` appliquée à un lacet rendu
   en sens inverse. Correct en ±Z, de dos en ±X, de profil en diagonale —
   exactement le symptôme RTS.
3. **Avant −Z supposé** : cinématiques (Spline Animate, Vehicle Pursuit),
   contraintes Look At / Aim en 3D, Constant Force relative. 180° d'erreur
   dans toutes les directions pour un modèle +Z.

Les modèles ne sont pas en cause : les 53 personnages Realistic Assets sont
déclarés `forward: "+Z", yawToForwardZ: 0` (MESHY.CERT.02), squelette,
clips et `Socket_Weapon` concordent (tests d'axe existants). Le Tactical
Pack reste `forward_axis: "unverified"` : son axe n'a jamais été mesuré, il
n'est ni confirmé ni inversé — à vérifier visuellement avant de le brancher
au contrôleur soldat. Le champ `orientation.yawToForwardZ` du catalogue
n'est toujours lu par aucun code moteur : il explique des véhicules/armes
de travers (−X majoritaires), pas des soldats à reculons.

## Correctif

- `js/core/look-direction.js` : `yawDegreesForDirection3d(dx, dz)` =
  `atan2(−dx, dz)`, inverse exact de `facingVector3d`. Point unique de la
  convention pour les producteurs de cap.
- NavMeshAgent (marche + cap d'arrivée de formation) et `playerFacing3d`
  utilisent ce helper.
- WarScript : `eulerOf`/`setEuler` négent le Y en 3D, alignés sur
  `rotationQuaternion3d` ; `transform.forward`, `LookAt`, `LookRotation`,
  `Translate` Self et `eulerAngles.y` décrivent désormais l'orientation
  dessinée.
- Cinématiques : `headingFromDirection` unique `atan2(−dx, dz)`, tangage
  inversé (nez haut = rotationX négative pour un avant +Z), déplacement de
  poursuite le long de l'avant rendu. Nouveau réglage `headingOffset`
  (défaut 0) sur Spline Animate et Vehicle Pursuit pour les modèles dont
  l'axe avant n'est pas +Z (180 pour un modèle −Z).
- Contraintes Look At / Aim et Constant Force : formules 3D alignées +Z
  (offsets d'axe Aim et signe de tangage inclus) ; la 2D est inchangée.

## Compatibilité (WL-COMPAT-001)

Aucun format de données ne change : ni scène, ni graphe Animator (les
paramètres `speed/moveX/moveY` sont implicites, non persistés), ni prefab.
Les anciens graphes sauvegardés fonctionnent tels quels. Ce qui change,
c'est le comportement de systèmes dont la sémantique promise était déjà
« tourner vers la direction de marche / regarder la cible » : ils le font
maintenant dans le sens dessiné. Les compensations existantes doivent être
retirées : scripts WarScript inversant X avant `LookRotation` (ancienne
page tourelle), `rotationOffset: 180` posés pour contourner l'ancien cap,
enfant visuel tourné de 180° sous un agent. Pour les modèles non +Z des
cinématiques, `headingOffset` remplace l'ancienne formule implicite.

La marche arrière reste un comportement volontaire : `moveY < 0` (foulée
inversée du gait) quand le déplacement est opposé au regard choisi, jamais
imposée par une inversion d'axe.

## Tests

`tests/facing-convention.test.mjs` : inverse exact avant/rendu, agent
NavMesh dans les quatre directions, demi-tour, duplication, formation
(cap du plan + cap d'arrivée), `playerFacing3d`, cinématiques, Look At,
Aim (quatre axes), Animator `moveX/moveY` (avance, recul volontaire,
latéral). Tests existants mis à jour là où ils verrouillaient l'ancienne
convention (cinématiques, Constant Force 3D, LookRotation WarScript) ;
le test Look At 2D est inchangé.

## Non certifié

AN.12 (rotation naturelle sur place) n'est **pas** certifié par ce
correctif : `playerFacing3d` est corrigé mais toujours sans appelant
runtime, et la validation visuelle en scène (CENDRE_01 en Play, quatre
directions + formation) reste à faire par le propriétaire après fusion.
