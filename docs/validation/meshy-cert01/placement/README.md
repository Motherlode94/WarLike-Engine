# MESHY.CERT.01 — Rapport : placement vertical des personnages (« personnages qui flottent »)

Date : 12 décembre 2026 · Moteur : `main` @ `1acd6762` · Chromium 158.0.8127.107 (headless, WebGL logiciel SwiftShader) · Playwright 1.62.1.
Aucun modèle, aucune texture, aucun fichier du moteur ou du renderer n'a été modifié pour ce rapport.

## Conclusion

**Les personnages ne flottent pas.** Mon signalement initial était une erreur de lecture d'une capture en basse résolution.
Ce que les mesures montrent :

1. Un objet créé par `prefab3d()` reçoit `elevation3d: 0`. Le Terrain de la scène de départ est une dalle de 0,25 m d'épaisseur dont le **dessus est à 0,25 m** (`elevation3d: 0`, `h: 16` px). Tout modèle créé ainsi a donc sa base **0,25 m sous la surface** du terrain : il est enfoncé, pas en l'air.
2. C'est identique pour les personnages natifs (GLB statique et riggé), les personnages convertis, un véhicule et deux bâtiments. La conversion FBX → GLB n'y change rien.
3. Sur un soldat de 1,8 m, 0,25 m cache les chevilles et les chaussures ; avec l'ombre projetée à basse résolution, la silhouette semble décollée du sol. Sur un char ou un bâtiment, le même enfoncement ne se remarque pas.
4. Le placement de l'éditeur (`placeEntityOnSurface3d`, utilisé par le glisser-déposer et l'outil Placement) pose correctement les 36 personnages : `elevation3d` = 0,25, pieds sur la surface.

Le seul écart réel concerne donc les chemins qui créent un objet **sans** passer par le placement sur surface.

## Reproduction

1. Ouvrir l'éditeur, créer un projet 3D (scène de départ : Main Camera, Terrain, Directional Light).
2. Dans la console du navigateur :
   ```js
   const L=p=>import(p);
   const [{state,notify},{prefab3d}]=await Promise.all([L('/js/core/state.js'),L('/js/assets/catalog-3d.js')]);
   const o=prefab3d('warlike-meshy-characters-generic-operator-black-operator-black',state.nextId++,0,0);
   state.entities.push(o);notify();
   o.elevation3d   // 0
   ```
3. Lancer Play : le soldat est coupé aux chevilles par le terrain.
4. Passer `o.elevation3d=0.25` : les chaussures apparaissent, le soldat est posé.

Même résultat avec un personnage converti (`warlike-meshy-characters-nations-france-soldier-france-soldier`).

## Mesures

### Vue de côté orthographique, en Play (`measurements.json`)

Caméra orthographique horizontale, fond uni ; trois rendus par modèle (terrain seul, modèle seul, les deux). L'écart est mesuré en pixels puis converti en mètres.

| Modèle | Origine | Base du modèle par rapport au dessus du terrain |
|---|---|---:|
| operator-black | GLB natif, statique | −0,259 m |
| operator-black (riggé) | GLB natif, riggé | −0,259 m |
| sniper-ghillie | GLB natif, statique | −0,259 m |
| sniper-ghillie (riggé) | GLB natif, riggé | −0,259 m |
| france-soldier | converti | −0,256 m |
| usa-soldier | converti | −0,259 m |
| pmc-mercenary | converti | −0,259 m |
| main-battle-tank | converti (véhicule, collider) | −0,274 m |
| ciws-turret | converti (bâtiment, collider) | −0,259 m |
| command-tower | GLB natif (bâtiment, collider) | −0,288 m |

Valeur attendue : −0,25 m. Les écarts de quelques centimètres viennent de la résolution (un pixel vaut 0,4 à 3 cm selon la taille du modèle). `elevation3d` reste à 0 en Play pour les dix modèles : la physique ne les déplace pas.

Captures : `france-soldier-side-ortho-play.png` (converti), `operator-black-native-side-ortho-play.png` (natif), `elevation-0-vs-0.25-play.png` (les mêmes soldats à 0 et à 0,25 m, natif et converti côte à côte).

### Comparaison des 36 personnages (`characters-comparison.json`)

| | 10 GLB natifs statiques | 10 GLB natifs riggés | 16 GLB convertis |
|---|---|---|---|
| Pivot (origine du GLB) | centre géométrique, 0,5 × hauteur | centre géométrique, 0,5 × hauteur | centre géométrique, 0,4997 à 0,5 × hauteur |
| Limites géométriques en Y (unités du fichier) | −0,9 à 0,9 | −0,90 à 0,91 (pose de liaison) | −0,48 à 0,50 |
| Hauteur source | 1,80 | 1,80 à 1,82 | 0,95 à 1,00 |
| Nœud racine | `mesh_uv.obj`, sans transformation | `Armature` → mesh + `Hips` | `model`, rotation +90° sur X (passage Z-haut → Y-haut de Blender), sans translation ni échelle |
| Squelette / animation | non | oui | non |
| `normalizedSize` catalogue vs moteur (écart max) | 0,0003 | 0,0003 | 0,0010 |
| `elevation3d` donné par `prefab3d()` | 0 | 0 | 0 |
| `elevation3d` après placement sur surface | 0,25 | 0,25 | 0,25 |
| `collision3d` / `collider3d` / `rigidbody3d` | false / aucun / aucun | false / aucun / aucun | false / aucun / aucun |

Différences réelles entre natifs et convertis : l'échelle du fichier source (1,8 contre environ 1 unité) et la rotation du nœud racine. Le moteur recentre et normalise la géométrie au chargement (`js/assets/real-models-3d.js`, `normalizationCenter`), donc ni l'une ni l'autre n'influe sur la position finale : la base du modèle est toujours à `elevation3d`.

## Cause dans le code (lecture seule)

- `js/assets/catalog-3d.js`, `prefab3d()` : `elevation3d: 0` pour tout objet.
- `js/core/clean-starter-scene.js` : Terrain = dalle `h: 16` (0,25 m), `elevation3d: 0`.
- `js/core/viewport-3d-shared.js`, `objectBounds3d()` : base de l'objet à `elevation3d`, donc dessus de la dalle à 0,25 m.
- `js/core/glb-visual-transform-3d.js`, `glbVisualPlacement3d()` : centre du GLB à `elevation + h/2`, donc base du modèle à `elevation3d`.
- `js/core/scene-graph-v2.js`, `placeEntityOnSurface3d()` : corrige l'élévation, mais seulement quand il est appelé.

Chemins qui créent un objet 3D sans placement sur surface (à confirmer par le responsable du moteur) : `js/ui/workspace.js` `add3d()` sans `placement`, `js/ui/inspector-assets.js` (bouton d'ajout), `js/ui/visual-asset-packs.js`, `js/ui/asset-hierarchy-drop.js`, et tout script qui appelle `prefab3d()` directement, dont le harnais `scripts/test-meshy-cert01-browser.mjs` et mes propres scripts de contrôle.

## Second constat : les modèles fins sont épaissis par le renderer

`objectBounds3d()` impose une boîte minimale de 0,25 m en largeur et en profondeur et de 0,2 m en hauteur, et `glbVisualScale3d()` étire le modèle axe par axe pour la remplir. Onze modèles ont un axe sous ce minimum (`min-box-stretch.json`) : 10 armes converties et le quadricoptère FPV natif.

Mesuré en Play, modèle tourné de 90° : le pistolet est rendu épais de 0,26 m pour 0,06 m au catalogue (× 4), l'AK-12 de 0,25 m pour 0,09 m (× 2,7). Capture : `pistol-thickness-rot90-play.png`.

MESHY.05 n'a pas introduit ce comportement : il vient de `objectBounds3d()`, que ce lot n'a pas touché. L'ancre de 0,39 m donnée au pistolet pour rester au-dessus de 4 px ne suffit donc pas à préserver ses proportions à l'écran.

## Non vérifié

- Le geste réel de glisser-déposer à la souris : j'ai appelé `view3d.surfaceAt()` et `placeEntityOnSurface3d()` avec un vrai lancer de rayon sur le terrain, pas simulé le geste.
- Les boutons d'ajout listés ci-dessus : identifiés à la lecture du code, non cliqués.
- La mitrailleuse .50 sur trépied : sa mesure de côté a été interrompue.
- GPU réel : tout a tourné en WebGL logiciel.
