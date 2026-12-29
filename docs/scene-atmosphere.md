# Rendu de la scène : Volume, brouillard, ciel et météo (2D et 3D)

Lot du 30 novembre 2026. Trois composants, rangés dans la catégorie **Rendu**, font du rendu une
donnée de la scène : ils sont enregistrés avec le projet, suivent Play / Stop, l'annulation, les
prefabs et le jeu exporté. Ils se créent par `GameObject ▸ Volume`, `GameObject ▸ Environnement`,
le menu Créer (« Rendu de la scène ») ou « Ajouter un composant ».

Règle tenue partout : **une scène qui n'a aucun de ces composants est dessinée comme avant**, et un
composant ajouté sans rien cocher ne change rien.

## Brouillard : aucun par défaut dans un nouveau projet, activation volontaire

Comme Unity (Lighting/Volumes + affichage Scène séparé), Unreal (acteur environnemental,
masquable dans la vue de travail) et Godot (`WorldEnvironment`, désactivé par défaut) :
les **paramètres environnementaux du niveau** et les **options de visualisation de
l'éditeur** sont deux choses distinctes.

| Source | Comportement |
| --- | --- |
| Nouveau projet / nouvelle scène | **Aucun brouillard** (`environmentDefaults:'explicit-fog-v1'` dans le projet) |
| Lighting | Fog décoché par défaut ; cocher = activation volontaire du niveau |
| Inspector (Sky) | Brume `Aucune` par défaut sur un Sky créé maintenant ; `Automatique` (brume d'origine) ou `Personnalisée` = choix explicite |
| Weather | Brouillard météorologique, seulement si le temps le demande |
| Volume | Fog localisé/global, décoché par défaut |
| Barre d'outils Scène | Bouton **Brouillard** : prévisualisation éditeur uniquement, jamais écrit dans le projet ; Play et export ignorent ce bouton |
| Play / export | Respectent les paramètres du niveau, rien d'autre |
| Scripts | Facultatifs, jamais obligatoires pour obtenir ou couper le brouillard |

Compatibilité : un projet existant, restauré sans le marqueur
`environmentDefaults:'explicit-fog-v1'`, garde la brume historique implicite
(sans Sky, ou Sky enregistré avant le champ Brume) : son rendu Play/export ne change
pas et aucune scène n'est réécrite. Pour couper cette brume dans un ancien projet,
ajouter un Sky et mettre Brume sur `Aucune`, ou cocher le Fog de Lighting à la place.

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

## Rayons, brume, nuages, température globale (3D) — gérables par toutes les méthodes

Champs ajoutés au **Sky** (tous neutres : un Sky enregistré avant les ignore et s'affiche comme avant) :

| Réglage | Effet |
|---|---|
| Rayons de lumière, intensité (0–3), longueur (part de l'écran) | Rayons du soleil à l'écran : le ciel clair autour du soleil, étiré vers lui ; troncs, feuillages, murs et trous des nuages les découpent. Caméras en perspective, soleil dans le champ ou juste au bord. Marchent même au niveau graphique sans post-traitement. |
| Brume : Aucune (défaut d'un Sky créé maintenant) / Automatique / Personnalisée ; densité, couleur, début (m), épaisseur en hauteur (m) | Automatique = la brume d'origine (22 m, gris-bleu), activation volontaire. Personnalisée : densité × (0 = aucune), couleur, distance où elle commence, et amincissement en altitude (0 = partout). |
| Nuages dans le ciel, couverture sans Weather, taille, vitesse, ombres | Couche de nuages à 600 m dans le ciel 3D ; avec un Weather, la couverture suit la météo (dégagé → orage) et la dérive suit le vent. Leurs ombres passent sur le sol. Un Sky créé depuis le menu les a activés. |

Champs ajoutés au **Weather** : **Température globale** (désactivée par défaut), **Température de base** (°C),
**Écart jour / nuit** (°C). Activée, la température suit l'heure (plus chaud à 15 h, plus froid à 3 h), baisse
sous les nuages, la pluie et l'orage, reste sous 0 °C quand il neige — et **remplace le °C de chaque rivière et
lac Gaia** : l'eau gèle (glace praticable), porte des plaques de glace ou fume avec elle, en éditeur et en jeu.

### Les mêmes réglages partout
`js/core/environment-controls.js` est la seule porte d'entrée ; l'Inspector, WarScript et Blueprint règlent les
mêmes champs, avec les mêmes bornes.

- **Inspector** : composants Sky et Weather.
- **WarScript** :
  - `Sky.Set("rayIntensity", 1.2f)`, `Sky.Get("hazeDensity")`, `Sky.SetEnabled("clouds", true)`, `Sky.IsEnabled("rays")`,
    `Sky.SetHour(18.5f)`, `Sky.GetHour()`, `Sky.SetHazeColor(new Color(1f, .6f, .3f))` ;
  - `Weather.SetType("rain", 0.8f, 3f)`, `Weather.GetType()`, `Weather.Set("windStrength", 1f)`, `Weather.Temperature()`.
- **Blueprint / WarNode** : actions « Ciel et météo · Régler une valeur », « Ciel et météo · Activer / désactiver »,
  « Ciel · Couleur de la brume » (en plus de « Weather · Changer le temps » et « Ciel · Régler l'heure ») ; données
  « Ciel et météo · Lire une valeur » et « Météo · Temps actuel ».

Noms des valeurs : `hour`, `dayMinutes`, `sunSize`, `glow`, `rayIntensity`, `rayLength`, `hazeDensity`, `hazeStart`,
`hazeHeight`, `cloudCover`, `cloudScale`, `cloudSpeed`, `weatherIntensity`, `windDirection`, `windStrength`,
`transition`, `temperature`, `dayNightSwing` ; en lecture seule : `currentTemperature`, `cloud`, `rain`, `snow`,
`fog`, `storm`. Options : `rays`, `clouds`, `cloudShadows`, `cycle`, `sun`, `moon`, `stars`, `lightning`,
`globalTemperature`. Monter `rayIntensity` allume les rayons ; régler une valeur de brume la passe en
Personnalisée ; régler `temperature` active la température globale.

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

Mesuré sur la même machine (carte AMD, 1280 × 720, atmosphère de la vitrine 2D, une image par
rafraîchissement) : Chrome et Edge tiennent 60 images par seconde avec moins d'une milliseconde de
script par image ; Firefox 25 à 30. Ce que Firefox fait sur la carte graphique et ce qu'il fait sur
le processeur n'est écrit nulle part : seule la mesure le dit (docs/browser-diagnostic.md).

- Le fond du ciel (dégradé, étoiles) est gardé et repeint seulement quand ses couleurs changent ; le
  soleil et la lune, qui bougent à chaque image d'une horloge qui tourne, sont dessinés à part.
- Le bloom du chemin canvas est calculé sur une copie au quart de la taille.
- Une réécriture du ciel et du brouillard « en dessins simples » (image mise de côté puis reposée,
  dégradés en bandes étirées) a été essayée puis **retirée** : elle ne gagnait rien dans Firefox
  (16,9 ms par image contre 13,8) et coûtait 2 ms de plus sur une machine sans carte graphique.
  Ciel et brouillard restent à environ 15 ms par image dans Firefox ; la suite se décidera sur la
  mesure opération par opération de la page de diagnostic.

**Le post-traitement des volumes a trois chemins, qui donnent la même image** :

| Chemin | Ce qu'il fait | Où il sert |
| --- | --- | --- |
| `canvas` | Filtres et fondus du canvas. La référence : exact, et le résultat reste dans le canvas. | Éditeur ; jeu partout où il tient la cadence (Chrome, Edge). |
| `layers` (calques de la page, `js/core/post-2d-layers.js`) | L'étalonnage est un filtre CSS sur le canvas du jeu (mêmes fonctions, même ordre) ; filtre de couleur, vignette et grain sont des calques fondus par-dessus ; le bloom est un halo calculé au quart de la taille par WebGL et ajouté au canvas ; l'interface du jeu est dessinée sur son propre canvas, au-dessus, pour ne pas être étalonnée. | Jeu construit : dès la première image (voir « Canvas jeune »), puis gardé s'il tient la cadence. Mesuré en jeu réel dans Firefox : 42 à 47 images par seconde, contre 14 par le canvas ; Chrome et Edge tiennent 60 sur les deux. |
| `gpu` (`js/core/post-2d-gl.js`) | Une passe WebGL recopiée dans le canvas. | Jeu avec aberration chromatique ou mise à l'échelle Pixel Perfect, si elle est plus rapide. |

Dans l'éditeur (« Tester ») et pour les jeux où les calques sont impossibles, le choix se fait
**sur la cadence réelle, en jeu** : chronométrer le script ne voit pas ce que le
navigateur paie après coup (l'ancienne mesure gardait le chemin canvas dans Firefox alors qu'il y
était le plus lent). Une fois les trente premières images passées, le moteur affiche 32 images par
le chemin canvas puis 32 par son concurrent (`layers`, ou `gpu` quand les calques ne peuvent pas
servir), et compare la médiane du temps entre deux images. Le chemin canvas reste, sauf si le
concurrent est nettement plus rapide (15 %). Une pause ou un à-coup pendant la mesure la relance.
Une seule comparaison par session. `usePost2dPath('canvas' | 'gpu' | 'layers' | 'auto')` force un
chemin (tests, diagnostic).

Les calques n'existent que pendant un jeu 2D qui en a besoin : quatre éléments placés juste après
le canvas du jeu, sans effet sur la souris ; à l'arrêt du jeu, au passage en 3D ou dès qu'une image
ne les demande plus, le filtre est retiré et ils sont masqués. Une scène sans Volume n'ajoute rien
à la page.

Limites du chemin `layers` :

- le canvas du jeu contient alors l'image **avant** étalonnage, vignette et grain : une capture
  prise en lisant ce canvas (capture de l'éditeur pendant un jeu) ne les montre pas ;
- pas d'aberration chromatique, pas de mise à l'échelle Pixel Perfect : ces images gardent un
  autre chemin ;
- l'image diffère du chemin canvas d'environ un niveau sur 255 en moyenne (la page arrondit une
  fois, le filtre du canvas après chaque étape), 6 au plus sur les scènes de test.

**Premières images d'un jeu construit.** Un jeu exporté ou joué depuis le site dessine ses premières
images sans Sky, Weather ni Volume : 45 au moins, et tant que ses sprites se chargent
(`js/core/atmosphere-hold.js`). Mesuré dans Firefox sur la vitrine 2D : avec l'atmosphère dès la
première image, toute la partie restait à 13 images par seconde, scène seule comprise ; avec
l'atmosphère arrivant une fois la scène affichée, la scène seule tient 60 et l'ensemble 30. La cause
n'est pas établie. Edge et Chrome tiennent 60 dans les deux cas. L'éditeur n'est pas concerné.
**Mesurée ensuite dans Firefox, cette retenue de 45 images ne suffit pas** (10 images par seconde,
scène seule à 13 ms).

**Canvas jeune.** Six démarrages mesurés dans Firefox, une page rechargée pour chacun, ont montré
ce qui met le jeu dans l'état lent : le chemin canvas du post-traitement utilisé pendant les
premières secondes du canvas. Utilisé après 300 images il ne fait aucun mal, et les calques dès la
première image non plus. Donc, tant que le canvas d'un jeu construit est jeune (360 images et 6
secondes), son post-traitement passe par les calques de la page dès qu'ils sont possibles, menu
compris. Ensuite les calques sont gardés sans comparaison s'ils ont tenu la cadence d'un écran,
sinon la comparaison a lieu. Avec aberration chromatique ou mise à l'échelle Pixel Perfect les
calques sont impossibles : ces jeux gardent l'ancien démarrage, donc l'état lent dans Firefox.
L'éditeur n'est pas concerné (docs/browser-diagnostic.md, « Les six démarrages »).

Mesures et rapports par navigateur : docs/browser-diagnostic.md.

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

`npm run test:layers:browser` (Chrome, rendu logiciel), sur captures de la page : un jeu sans
atmosphère n'ajoute rien à la page ; étalonnage, filtre de couleur, vignette et bloom donnent
l'image du chemin canvas (écart moyen 1,1 à 1,3 niveau, 6 au plus), avec et sans Sky ; l'interface
n'est pas étalonnée ; Stop retire tout et l'éditeur revient à son image ; grain ; aberration
chromatique (les calques s'effacent) ; choix laissé au moteur ; jeu 2D exporté (même image).

## Non vérifié, limites

- Chrome, Edge et Firefox réels sur une carte AMD : pixels vérifiés par la page de diagnostic,
  cadence mesurée en jeu réel par le banc d'essai (docs/browser-diagnostic.md). Chrome et Edge :
  60 images par seconde. **Firefox ne tient pas 60 images par seconde avec l'atmosphère complète de la
  vitrine 2D** : un jeu lancé normalement y tourne à 42-47 images par seconde (10 à 14 avant la
  règle du canvas jeune), le temps le plus fréquent entre deux images étant celui de l'écran ; ce
  qui manque n'a pas de coupable unique. Chrome et Edge, mesurés seuls avec cette règle : 60 sur
  tous les chemins, calques gardés.
  Safari : non testé.
- L'image des calques de la page ne peut pas être relue par un script : dans un vrai navigateur
  elle se vérifie à l'œil (deux aperçus côte à côte dans la page de diagnostic) ; les captures
  automatiques ne sont faites que dans Chrome.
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

Les attentes `async` sans effet des scripts du dépôt (`page.waitForFunction` reçoit une promesse,
toujours vraie) sont corrigées depuis le 1er décembre 2026 : dix-huit attentes dans huit scripts
passent par `waitForBrowserCondition`, et `tests/browser-waits.test.mjs` interdit d'en réintroduire.
