# Diagnostic du navigateur

`diagnostic.html` (et son script `diagnostic.js`), à la racine du site : une page à ouvrir à la main dans n'importe quel navigateur
(Edge, Firefox, Safari, téléphone) pour savoir ce que **ce navigateur et cette carte graphique**
font des parties du moteur qui en dépendent. Elle tourne seule en trois quarts de minute environ,
onglet affiché (elle attend de l'être), et produit un rapport à copier.

Elle n'ouvre aucun projet, n'écrit rien dans le stockage du navigateur et ne demande rien hors du
site : elle charge des modules du moteur et les exerce.

| Partie | Ce qui est vérifié |
| --- | --- |
| Navigateur | Agent, écran, densité, cœurs (information). |
| Carte graphique | Nom du rendu WebGL (carte réelle ou rendu logiciel), limites ; shader du ciel compilé, ciel de midi, soleil, ciel de minuit ; shaders du post-traitement compilés, saturation −100, filtre rouge, vignette. |
| Canvas 2D | Présence des filtres du canvas ; scène sans composant inchangée ; saturation, filtre de couleur, exposition, teinte, bloom ; brouillard aux trois modes comparé aux formules ; vignette ; ciel de midi et de nuit, lune, voile de nuit ; nuages et brouillard de la météo. |
| Jeu | Chaîne de la simulation jusqu'à l'objectif, chronologie de la zone du Battle Royale, règle du saut sur la tête. |
| Vitesse | Onglet affiché ou non ; images par seconde de la page ; **en rafale, sans affichage** : coût d'une passe d'atmosphère 2D en 1280 × 720, des deux chemins du post-traitement, puis de chaque effet séparément. |
| Cadence | L'atmosphère de la vitrine 2D (ciel dont l'heure tourne, nuages, brouillard, bloom, étalonnage, vignette) sur un canvas **affiché dans la page**, une image par rafraîchissement de l'écran, **jamais relu** : images par seconde atteintes, temps de script par image, plus long écart. D'abord le moteur laissé à lui-même, comme en jeu (il compare ses chemins sur la cadence réelle puis en garde un), ensuite chacun de ses trois chemins : canvas, carte graphique puis recopie, calques de la page. |
| Opérations | Ce que coûte chaque opération du canvas dans ce navigateur, en cadence réelle : une opération par image, par-dessus la même petite scène, sur un canvas neuf, affiché, jamais relu. Aplats par mode de fondu, dégradés, images dessinées dans le canvas (canvas hors page, ImageBitmap), copies depuis le canvas, transferts avec WebGL ; puis le ciel et le brouillard du moteur ; puis ce qui peut être laissé à la page (dégradés CSS, bloom par filtre SVG, bloom en calque). Résultat : images par seconde / ms de script par image. |
| Aperçu | Sous le tableau, la même image d'un jeu par le chemin canvas (à gauche) et par les calques de la page (à droite). Une page ne peut pas relire ce que son compositeur affiche : **cette comparaison se fait à l'œil**. |

Les lignes « en rafale » enchaînent des images qui ne sont jamais affichées, puis relisent un pixel :
elles comparent les effets entre eux, elles ne disent pas la cadence d'un jeu. C'est la partie
« Cadence » qui la dit.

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
la cadence est mesurée pour le moteur et ses trois chemins, les deux aperçus sont la même image
(comparés sur capture : écart moyen 1,3 niveau, 5 au plus), rien n'est écrit dans le stockage,
aucune requête ne sort du site. `tests/diagnostic-page.test.mjs`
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
image en cadence réelle). La cadence réelle a été mesurée ensuite.

### Cadence réelle (même jour, même machine, onglet affiché, 1280 × 720)

Images par seconde, et millisecondes de script par image entre parenthèses. Les trois dernières
colonnes étaient des candidats que la page essayait alors ; ils n'y sont plus.

| Navigateur | Scène seule | Comme en jeu | Canvas | Carte graphique puis recopie | WebGL affiché sans recopie | CSS sans bloom | Canvas sans carte graphique |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chrome 158 | 60 | 60 (0,9) | 60 (0,9) | 60 (2,2) | 60 (2,3) | 59 (0,5) | 60 (0,8) |
| Edge 158 | 60 | 60 (0,9) | 60 (0,7) | 60 (2,1) | 60 (1,9) | 60 (0,3) | 60 (0,6) |
| Firefox 149 | 60 | 30 (28,9) | 22 (44,9) | 31 (31,3) | 37 (26,2) | 59 (13,8) | 26 (38,1) |

Lecture.

- Chrome et Edge tiennent la cadence de l'écran sur tous les chemins : rien à corriger, le chemin
  canvas y reste.
- Firefox est à 30 images par seconde en jeu, et le moteur y choisissait mal : il gardait le canvas
  (22) alors que la carte graphique faisait 31. Il chronométrait le script, qui ne voit pas ce que
  Firefox paie après le dessin.
- Dans Firefox, le ciel et le brouillard coûtent à eux seuls 13,8 ms par image (colonne CSS : tout
  le post-traitement y est fait par la page, il ne reste qu'eux dans le script).
- Seul le candidat « page » tient la cadence dans Firefox ; afficher la passe WebGL sans la
  recopier plafonne à 37 (envoyer le canvas à WebGL y coûte une douzaine de millisecondes).

Décision, faite dans le moteur (docs/scene-atmosphere.md, « Coût en 2D ») : ciel et brouillard
redessinés avec les seules opérations que Firefox garde sur la carte graphique ; troisième chemin
de post-traitement par les calques de la page ; choix du chemin sur la cadence réelle, en jeu.
**Ces trois changements n'ont pas encore été mesurés dans Firefox** : la ligne « comme en jeu » et
la ligne « calques de la page » d'un nouveau rapport le diront, et les deux aperçus sous le tableau
montreront si l'image des calques y est la bonne.

Sur la machine de test (Chrome, rendu logiciel, sans carte graphique) : canvas 28 images par
seconde, calques 24 (le halo du bloom passe par WebGL, lent sans carte), carte graphique puis
recopie 13 ; le moteur garde le canvas.

### Firefox après ces changements (même jour, onglet affiché)

| Ligne « Cadence » | Images par seconde | Script par image |
| --- | --- | --- |
| Scène seule | 60 | 0,1 ms |
| Comme en jeu (chemin gardé : calques de la page) | 23 | 42,9 ms |
| Chemin canvas | 25 | 40,1 ms |
| Carte graphique puis recopie | 27 | 36,7 ms |
| Calques de la page | 23 | 44,3 ms |
| Calques de la page, sans bloom | 57 | 16,9 ms |

Lecture, sans l'embellir.

- **Sans bloom, les calques tiennent presque la cadence** (57 contre 25 par le canvas) : pour un
  Volume qui étalonne, teinte, vignette ou met du grain, le chemin fait ce qui était attendu.
- **Avec bloom, rien n'est gagné** : 23 images par seconde. Le halo (canvas réduit, envoyé à WebGL,
  flouté, redessiné dans le canvas) coûte 27 ms par image dans Firefox.
- **Le ciel et le brouillard coûtent toujours une quinzaine de millisecondes** (16,9 ms de script
  alors que tout le reste est fait par la page). Leur réécriture en « dessins simples » reposait sur
  une supposition — que Firefox ne relit le canvas que pour `destination-over` et les dégradés —
  que cette mesure contredit. Elle a été retirée du moteur.
- Les 21 vérifications de pixels restent bonnes.

Suite : la page mesure maintenant le coût de **chaque opération du canvas** en cadence réelle
(partie « Opérations »), ainsi que trois façons de laisser le ciel, le brouillard et le bloom à la
page. Le ciel et le bloom ne seront réécrits qu'avec ces chiffres pris dans Firefox.
