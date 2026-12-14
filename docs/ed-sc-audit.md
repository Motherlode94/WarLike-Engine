# ED.SC — audit de la navigation et de la sélection de la vue Scène (lecture seule)

Date : 2026-12-14. Méthode : lecture du code sur `origin/main` (a8d8e14d). Aucun test navigateur, aucune modification du moteur.
Cadre : WL-GODOT-001 (Godot est le backend cible de la vue Scène ; le backend historique ne reçoit que des correctifs P0) et gel fonctionnel.
Fiabilité : « absent » signifie « non trouvé par recherche de mots-clés », pas « prouvé absent ».

| Réf. | Sujet | État dans le code | Écart principal |
|---|---|---|---|
| ED.SC.01 | Orbite précise autour de la sélection | Orbite Alt + clic gauche autour de `view3d.target` (`viewport-3d-editor-camera.js`, pointerdown/pointermove). Tangage borné à ±1,48 rad. | La cible n'est pas recalée sur la sélection automatiquement ; seul le bouton Cadrer déplace la cible. |
| ED.SC.02 | Zoom progressif vers le pointeur | La molette ne change que `view3d.radius` (`viewport-3d-game-flow.js`, écouteur `wheel`), exponentielle douce. | Le zoom va vers la cible, pas vers le pointeur : absent. |
| ED.SC.03 | Panoramique fluide | Pan par glisser (molette appuyée, outil main), pas proportionnel à la distance (`radius/hauteur`). | Pas d'inertie ni de lissage ; l'entrée est directe. |
| ED.SC.04 | Cadrage automatique des objets | `focusScene3d` (`viewport-3d-shared.js`) cadre la sélection, sinon les objets visibles ; rayon = 1,8 × l'étendue max. | **Correction** : le raccourci F existe déjà (`js/ui/desktop-interactions.js:66` → `frameEditorSelection()` → `#view3dFocus` → `focusScene3d`). Mon premier audit l'avait manqué (recherche limitée à `viewport-3d-*`). Vérifié en navigateur sur main : sélection de « Bench 7 » puis touche F → cible = centre de l'objet (−73,07 ; −16,14), rayon 9,5. Il reste un point d'amélioration, non réalisé : le rayon est calculé sur la sphère englobante (1,8 × étendue max), pas sur le champ de vue, et le cadrage est instantané (pas de glissement). Aucun code modifié pour ED.SC.04. |
| ED.SC.05 | Vues orthographiques | L'objectif orthographique existe pour les caméras (`scene-camera-3d.js`, uniforme du rendu, rayon de picking orthographique). | Aucun préréglage Haut/Face/Côté pour la caméra de l'éditeur trouvé. |
| ED.SC.06 | Picking accéléré par index spatial | `pickEntity3d` (`viewport-3d-picking.js`) parcourt toutes les entités avec un test boîte orientée : O(n) par clic, distance max 300 m. | `spatial-index-3d.js` existe (cellules de 128) mais n'est utilisé que par `physics-3d.js` et `player-modules.js`, pas par le picking. |
| ED.SC.07 | Sélection des objets imbriqués | Le picking renvoie l'entité touchée elle-même. | Pas de logique racine/descente (premier clic sur le parent, puis enfant) trouvée. À confirmer en navigateur. |
| ED.SC.08 | Gizmos par axe et par plan | Flèches par axe X/Y/Z, boîtes d'échelle et pastilles de rotation par axe (`gizmos-3d.js`). | Poignées de plan (XY/XZ/YZ) : absentes. |
| ED.SC.09 | Gestion fiable des pivots | Sélecteur Centre / Base / Sommet / Personnalisé avec décalage, mémorisé dans `warlike.gizmo.pivot`. | Existe ; la fiabilité (groupes, enfants, annulation) n'est pas vérifiée. |
| ED.SC.10 | Contours de sélection configurables | Un passage de rendu dessine un contour des objets sélectionnés (`viewport-3d-renderer.js`, passage « outline »). | Aucun réglage trouvé (couleur, épaisseur, mode) ; le contour semble fondé sur les boîtes englobantes. |
| ED.SC.11 | Cartes de plusieurs kilomètres | Rayon d'orbite max 750 m ; terrain Gaia jusqu'à 1000 m ; plan lointain par défaut 300 m (`cam.farClip\|\|300`). | Pas d'origine flottante ni de chargement par zones trouvés ; flottants 32 bits à grande distance. |
| ED.SC.12 | Délégation spatiale à Godot | WL-GODOT-001 : Godot cible pour Scene/Game View. Importeur `.tscn` limité déjà présent. | GODOT.01 (prototype WebAssembly) toujours bloqué : l'hôte de téléchargement de Godot est refusé par le réseau de la session. |

## Lecture

- Déjà couvert, au moins en partie : ED.SC.01 (orbite), 03 (pan), 04 (cadrage sélection), 09 (pivots), 10 (contour fixe).
- Manques simples sur le backend historique : 02 (zoom vers le pointeur), 04 (raccourci), 06 (brancher l'index existant sur le picking).
- Manques lourds, à ne pas reconstruire sur le backend historique d'après WL-GODOT-001 : 05, 08 (plans), 10 (configurable), 11.
- Dépendance : ED.SC.12 conditionne le reste ; sans GODOT.01, aucun choix de couverture n'est confirmé.

## Proposition (non engagée)

1. Débloquer GODOT.01 (autoriser l'hôte de Godot ou fournir un export Web).
2. Ne traiter sur le backend historique que 02, 04 et 06, en un seul lot, si le propriétaire l'autorise.
3. Laisser 05, 08 (plans), 10, 11 à Godot.
