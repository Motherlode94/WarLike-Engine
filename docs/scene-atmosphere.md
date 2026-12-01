# Rendu de la scène : Volume, brouillard, ciel et météo (2D et 3D)

Lot du 30 novembre 2026. Trois composants, rangés dans la catégorie **Rendu**, font du rendu une
donnée de la scène : ils sont enregistrés avec le projet, suivent Play / Stop, l'annulation, les
prefabs et le jeu exporté. Ils se créent par `GameObject ▸ Volume`, `GameObject ▸ Environnement`,
le menu Créer (« Rendu de la scène ») ou « Ajouter un composant ».

Règle tenue partout : **une scène qui n'a aucun de ces composants est dessinée comme avant**, et un
composant ajouté sans rien cocher ne change rien.

## Volume

Calqué sur le Volume d'URP (Unity 6.6).

| Champ | Effet |
| --- | --- |
| Mode | `Global` : partout. `Local` : quand la caméra est dans la boîte de l'objet. |
| Blend Distance | Fondu, en mètres, autour de la boîte d'un volume Local. |
| Weight | Dose du volume, de 0 à 1. Pilotable par Blueprint (« Volume · Weight », avec durée). |
| Priority | Le plus élevé s'applique en dernier. |

Sept effets, chacun avec sa case à cocher : Bloom, Color Adjustments (Post Exposure, Contrast,
Color Filter, Hue Shift, Saturation), White Balance (Temperature, Tint), Vignette, Chromatic
Aberration, Film Grain, **Fog**.

Écart avec Unity : une case par effet, pas une case par propriété.

### Fog

Les trois modes de la fenêtre Lighting d'Unity : `Linear` (Start, End), `Exponential` et
`Exponential Squared` (Density). En plus : hauteur de base et atténuation en hauteur, part du
ciel prise par le brouillard, halo autour du soleil.

## Sky

Un vrai ciel à la place de la couleur unie : dégradé de l'horizon au zénith, disque du soleil,
lune et étoiles la nuit, horizon chaud à l'aube et au crépuscule.

**Le Sky porte l'heure de sa scène.** Champs `Heure de la scène`, `Cycle jour / nuit pendant le
jeu`, `Durée d'une journée entière (minutes)`.

- Dans l'éditeur, la vue montre cette heure ; le curseur ☀ de la vue et ses raccourcis l'écrivent
  sur le Sky (annulable).
- Dans le jeu, l'horloge part de cette heure et tourne si le cycle est coché. Le Blueprint
  « Heure » la déplace ; Stop rend à la scène son heure.
- Un Sky créé par le menu reprend l'heure et le cycle en cours dans la scène.
- Sans Sky, rien ne change : l'horloge de la vue 3D reste celle d'avant.

Pourquoi : avant ce lot, l'heure et le cycle n'étaient enregistrés que dans le fichier de scène
(`warlike-scene.json`), ni dans le projet du Hub ni dans le jeu exporté. Une scène de nuit
revenait à 14 h à la réouverture. Portée par un composant, l'heure voyage avec les entités, sans
changement de format.

Variables Blueprint : `sky_hour`, `sky_period` (`aube`, `jour`, `crépuscule`, `nuit`), et un signal
au changement de période.

## Weather

Six temps : `clear`, `cloudy`, `rain`, `storm`, `snow`, `fog`, avec intensité, vent, transition
douce, changement automatique et éclairs. La pluie et la neige sont un calque par-dessus la vue,
en jeu seulement. Blueprint « Météo » pour changer de temps ; variables `weather_type`,
`weather_cloud`, `weather_rain`, `weather_snow`, `weather_fog`, `weather_wind`.

## En 2D

Mêmes composants, mêmes champs, dessinés avec ce qu'un canvas 2D sait faire
(`js/core/atmosphere-2d.js`). Seule la disposition change :

| | 3D | 2D |
| --- | --- | --- |
| Ciel | Dôme autour de la caméra | Dégradé derrière la scène : haut de l'écran = zénith, bas = horizon |
| Soleil, lune | Là d'où vient la lumière | Traversent l'écran : à gauche à 6 h, en haut à midi, à droite à 18 h ; la lune douze heures plus tard |
| Heure sur la scène | Lumière du soleil | Voile bleu sombre la nuit, chaud à l'aube et au crépuscule ; aucun voile en plein jour |
| Nuages | Soleil et ciel assombris | Voile gris sur la scène, sombre la nuit |
| Fog | Par distance à la caméra | La scène entière est voilée comme un objet à 15 m ; l'atténuation en hauteur l'éclaircit vers le haut, dans le monde (vue de côté) |
| Volume Local | Caméra dans la boîte | Centre de la vue dans le rectangle de l'objet |
| Post-traitement | Pile WebGL | Filtres et fusions du canvas, dans le même ordre |

Ordre d'une image 2D : scène → voiles de l'heure et des nuages (sur la scène seulement) → ciel
(peint derrière) → lumières 2D et particules → brouillard, éclair, post-traitement → bandes de la
caméra → interface du jeu (jamais étalonnée).

Sans effet en 2D : « Part du ciel » et « Halo du soleil » du Fog.

## Corrigé au passage

- **Points noirs sur les surfaces éclairées en 3D.** Un terme de Fresnel recevait une base très
  légèrement négative (`pow` d'un négatif = pixel noir). Mesuré sur le rendu logiciel : 27 % des
  pixels du sol, puis 0 %. Non mesuré sur une vraie carte graphique.
- **Attentes des tests navigateur.** `page.waitForFunction` de Playwright 1.62 n'attend pas un
  prédicat `async` : la promesse compte pour vraie tout de suite. Les trois scripts de ce lot et
  des deux précédents (`test-volume`, `test-rts-extension`, `test-fps-extension`) passent par une
  attente qui interroge vraiment la page. Six autres scripts du dépôt ont le même défaut (liste en
  bas) et ne sont pas modifiés ici.

## Coût en 2D

- Le fond du ciel (dégradé, étoiles) est gardé et repeint seulement quand ses couleurs changent ; le
  soleil et la lune, qui bougent à chaque image d'une horloge qui tourne, sont dessinés à part.
- Le bloom est calculé sur une copie au quart de la taille (seize fois moins de pixels filtrés),
  puis étiré sur l'image.
- Le post-traitement des volumes a deux chemins qui donnent la même image : une passe sur la carte
  graphique (js/core/post-2d-gl.js, mêmes formules que les filtres CSS) ou les opérations du canvas.
  Le plus rapide dépend de la machine et du navigateur : les filtres du canvas sont lents là où
  l'image doit être relue depuis la carte graphique (Firefox), WebGL est lent là où il n'y a pas de
  carte graphique. Le moteur chronomètre donc les deux chemins sur les seize premières images qui
  en ont besoin et garde le plus rapide (la carte graphique doit gagner d'au moins 10 %).
- Mesures et rapports par navigateur : docs/browser-diagnostic.md.

## Vérifié

Tests unitaires : `tests/volume.test.mjs`, `tests/atmosphere.test.mjs`,
`tests/atmosphere-2d.test.mjs`.

Navigateur réel (Chrome, rendu logiciel), `npm run test:volume:browser` ou une partie à la fois
(`legacy`, `high`, `sky`, `2d`, `export`) :

- 3D, niveaux « classique » et « élevé » : chaque effet mesuré sur capture, volume Local, Inspector,
  Play, fondu par Blueprint, Stop, annulation.
- 3D : ciel, soleil, lune, étoiles, nuages, brouillard, pluie, neige, orage, Stop.
- 2D : valeurs des pixels comparées aux formules (étalonnage, brouillard aux trois modes,
  hauteur, vignette, voile de nuit), bloom, aberration, grain, volume Local, Inspector, jeu
  (heure du Sky, cycle, pluie, vignette), Stop.
- **Une scène 2D sans ces composants a exactement les mêmes pixels que la version précédente du
  moteur** (comparaison avec `main` avant ce lot, sur la même scène).
- Jeux exportés 2D et 3D : l'heure du Sky, la météo et le brouillard arrivent dans le jeu, sans
  aucune requête extérieure.

## Non vérifié, limites

- Edge, Firefox et Safari réels, et une vraie carte graphique : non testés. Chrome et Edge
  partagent le même moteur de rendu.
- En 2D, Contrast, Hue Shift, la saturation au-dessus de 100 % et Bloom passent par les filtres du
  canvas. Un navigateur qui ne les a pas n'applique que l'exposition et la désaturation.
- En 3D, la comparaison au pixel près avec la version précédente n'est plus possible : la
  correction des points noirs change l'image.
- Pas de brouillard volumétrique ni de rayons de lumière.
- La pluie est un calque d'écran : elle tombe aussi à l'intérieur. Pas de son de pluie ni de
  tonnerre.
- En 3D, le ciel n'est dessiné que pour la caméra principale, pas en vue orthographique.
- Le vent de la météo ne pilote pas le composant Wind Zone.
- L'horloge du Sky continue pendant le menu de pause d'un jeu 2D, comme la météo.

Scripts du dépôt qui gardent une attente `async` sans effet :
`test-authoring-integrity-browser`, `test-chambre07-export-browser`,
`test-complex-production-browser`, `test-legacy-scene-reopen-browser`,
`test-real-glb-retarget-browser`, `test-reference-editor-browser`, `test-unity-parity-browser`.
