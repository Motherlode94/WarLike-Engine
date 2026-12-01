# Diagnostic du navigateur

`diagnostic.html` (et son script `diagnostic.js`), à la racine du site : une page à ouvrir à la main dans n'importe quel navigateur
(Edge, Firefox, Safari, téléphone) pour savoir ce que **ce navigateur et cette carte graphique**
font des parties du moteur qui en dépendent. Elle tourne seule en une vingtaine de secondes, onglet
affiché (elle attend de l'être), et produit un rapport à copier.

Elle n'ouvre aucun projet, n'écrit rien dans le stockage du navigateur et ne demande rien hors du
site : elle charge des modules du moteur et les exerce.

| Partie | Ce qui est vérifié |
| --- | --- |
| Navigateur | Agent, écran, densité, cœurs (information). |
| Carte graphique | Nom du rendu WebGL (carte réelle ou rendu logiciel), limites ; shader du ciel compilé, ciel de midi, soleil, ciel de minuit ; shaders du post-traitement compilés, saturation −100, filtre rouge, vignette. |
| Canvas 2D | Présence des filtres du canvas ; scène sans composant inchangée ; saturation, filtre de couleur, exposition, teinte, bloom ; brouillard aux trois modes comparé aux formules ; vignette ; ciel de midi et de nuit, lune, voile de nuit ; nuages et brouillard de la météo. |
| Jeu | Chaîne de la simulation jusqu'à l'objectif, chronologie de la zone du Battle Royale, règle du saut sur la tête. |
| Vitesse | Onglet affiché ou non ; images par seconde de la page ; **en rafale, sans affichage** : coût d'une passe d'atmosphère 2D en 1280 × 720, des deux chemins du post-traitement, puis de chaque effet séparément. |
| Cadence | L'atmosphère de la vitrine 2D (ciel dont l'heure tourne, nuages, brouillard, bloom, étalonnage, vignette) sur un canvas **affiché dans la page**, une image par rafraîchissement de l'écran, **jamais relu** : images par seconde atteintes, temps de script par image, plus long écart. D'abord le moteur (son choix, puis chacun de ses deux chemins), ensuite trois candidats que seule cette page essaie. |

Les lignes « en rafale » enchaînent des images qui ne sont jamais affichées, puis relisent un pixel :
elles comparent les effets entre eux, elles ne disent pas la cadence d'un jeu. C'est la partie
« Cadence » qui la dit. Ses trois candidats ne sont pas dans le moteur ; ils servent à choisir la
suite avec des chiffres :

- **carte graphique affichée directement** : la passe WebGL du post-traitement est montrée sous le
  canvas, qui est vidé et ne garde que l'interface du jeu ; plus de recopie vers le canvas ;
- **compositeur de la page (CSS)** : contraste et saturation par un filtre CSS sur le canvas,
  vignette par un calque fondu ; rien n'est transféré, mais pas de bloom, et l'interface dessinée
  dans le canvas est étalonnée avec le reste ;
- **canvas sans carte graphique** : le même chemin canvas sur un canvas déclaré « lu souvent », que
  le navigateur garde en mémoire centrale.

Chaque ligne donne les valeurs lues et les valeurs attendues. Les lignes « info » décrivent la
machine et ne comptent pas dans le verdict.

## Limites

- La page ne lance ni l'éditeur ni un jeu complet : elle ne remplace pas un essai des kits dans le
  navigateur visé. Le shader principal de la vue 3D (éclairage, ombres) n'est pas exercé ici, il
  n'existe pas hors de la vue.
- Sans filtres du canvas, les lignes exposition, teinte et bloom sont omises, pas en écart : le
  moteur s'en passe en 2D (voir `docs/scene-atmosphere.md`).

## Vérifié

`npm run test:diagnostic:browser` (Chrome, rendu logiciel) : les 21 vérifications sont bonnes,
rien n'est écrit dans le stockage, aucune requête ne sort du site. `tests/diagnostic-page.test.mjs`
garde la page inoffensive et hors des jeux exportés. 
## Rapports reçus (1er décembre 2026, même machine Windows, 12 cœurs)

| Navigateur | Rendu WebGL | Vérifications | Atmosphère 2D en 1280 × 720 | Affichage |
| --- | --- | --- | --- | --- |
| Edge 158 | AMD Radeon Graphics (0x1636), Direct3D 11 | 21 bonnes | 6,7 ms par image | 62 images/s |
| Firefox 149 | « Radeon HD 3200, or similar » (Firefox masque le vrai nom), Direct3D 11 | 21 bonnes | 36,4 ms par image | 2 images/s |

Les valeurs lues sont les mêmes à une unité près dans Chrome, Edge et Firefox. Dans Firefox,
l'atmosphère 2D est cinq fois plus lente, et les 2 images par seconde ne sont pas expliquées : la
page ne notait pas si l'onglet était affiché (Firefox ralentit exprès un onglet en arrière-plan).
Depuis, la page indique l'état de l'onglet et le coût de chaque effet séparément.

Second rapport Firefox 149 (onglet affiché), en ms par image à 1280 × 720 : scène seule 0,3 · ciel
4,4 · brouillard avec hauteur 8 · étalonnage par filtres 18,4 · filtre de couleur 4,2 · vignette
5,7 · bloom 18,3 · grain 7,8 · aberration chromatique 34,3 · pile complète 34.

Lecture : dans ce Firefox, chaque opération plein écran autre qu'un simple dessin coûte 4 à 8 ms,
et tout ce qui passe par un filtre du canvas environ 18 ms (l'image est relue depuis la carte
graphique). Edge fait la pile complète en 6,7 ms sur la même machine. Corrigé depuis :
l'exposition seule ne passe plus par un filtre, et le post-traitement 2D a maintenant un second
chemin sur la carte graphique, choisi par mesure (voir docs/scene-atmosphere.md, « Coût en 2D »).
La page vérifie les pixels de ce chemin et affiche le coût des deux, avec le choix du moteur sur la
machine. Sur la machine de test, sans carte graphique : carte graphique 50 ms, canvas 11 ms, le
moteur garde le canvas.

### Rapports avec les deux chemins (même jour, même machine)

| Navigateur | Onglet | Vérifications | Atmosphère 2D en rafale | Pile en rafale : carte graphique · canvas | Choix du moteur |
| --- | --- | --- | --- | --- | --- |
| Chrome 158 | affiché | 21 bonnes | 1,8 ms | 2,8 · 2,6 ms | canvas |
| Edge 158 | en arrière-plan | 21 bonnes | 3,2 ms | 4 · 4,6 ms | canvas |
| Firefox 149 | en arrière-plan | 21 bonnes | 56,2 ms | 44,4 · 52,8 ms | canvas |

Lecture. Les 21 vérifications passent maintenant par le chemin WebGL : ses pixels sont donc bons
dans Chrome, Edge et Firefox sur cette carte. Dans Chrome et Edge les deux chemins se valent et
l'atmosphère complète coûte 2 à 3 ms : rien à corriger. Dans Firefox les deux chemins sont lents
en rafale, mais ce rapport a été pris onglet masqué et la mesure en rafale n'est pas la situation
d'un jeu (sur la machine de test, la même atmosphère donne 9 ms en rafale et 20 ms de script par
image en cadence réelle). **La cadence réelle dans Firefox, et le candidat qui l'améliore, restent
à lire dans un rapport pris avec la partie « Cadence », onglet affiché.** L'affichage du
post-traitement n'est pas réécrit avant ce rapport.
