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
page.

### Opérations, une par une (Firefox 149 et Edge 158, même machine)

Dans les deux navigateurs, **chaque opération prise seule tient 60 images par seconde avec moins
de 0,5 ms de script par image** : aplats dans les cinq modes de fondu (`destination-over` et
`multiply` compris), dégradés linéaire et radial, images tirées d'un canvas hors page ou d'une
ImageBitmap, copies depuis le canvas, mise de côté puis retour, filtre du canvas sur une copie,
transferts vers et depuis WebGL, ciel et brouillard du moteur cas par cas (0,2 à 0,3 ms), dégradés
CSS, bloom par filtre SVG, bloom en calque.

Et pourtant, dans le même rapport Firefox, la scène d'essai « Cadence » reste lente : 26 images
par seconde par le canvas, 31 par les calques, 60 par les calques sans bloom mais avec 12 ms de
script. Edge y tient 60 partout avec moins d'une milliseconde.

Lecture. Aucune opération n'est lente en elle-même dans Firefox : la lenteur n'apparaît que sur la
scène d'essai, quatre rectangles avec toute l'atmosphère par-dessus. La cause n'est pas établie.
Hypothèse non vérifiée : Firefox traite différemment un canvas dont les opérations inhabituelles
sont la majorité, ce qui est le cas de cette scène et non d'un jeu (une centaine de sprites pour une
dizaine d'opérations d'atmosphère). Conséquence certaine : **cette scène d'essai ne dit pas la
cadence d'un jeu dans Firefox, et elle a servi à tort de mesure depuis le début.** Le chemin des
calques a été construit sur elle ; il reste correct (même image) et le moteur ne le garde que s'il
est plus rapide en jeu.

## Banc d'essai en jeu réel

`play.html?game=vitrine-2d&bench=1` (et `vitrine-3d`) : le lecteur du site charge la vitrine —
construite par le module que l'éditeur utilise pour « Créer → Vitrine » —, lance le jeu comme un
joueur (bouton « Jouer »), le laisse tourner et compte la cadence réellement atteinte : images par
seconde, temps entre deux images (le plus fréquent, 95 %, le pire), temps de script de la passe de
rendu (profileur du moteur, F7). Un rapport à copier s'affiche à la fin. Rien n'est relu dans le
canvas, rien n'est enregistré ; le module n'est chargé que si l'adresse le demande et ne part pas
dans les jeux exportés.

En 2D, par défaut, le jeu démarre **comme pour un joueur**, et le banc mesure : toute l'atmosphère,
le moteur laissé à lui-même (avec le chemin gardé) ; la scène seule (Sky, Weather et Volume coupés
en cours de jeu) ; les calques de la page avec tout, puis sans le ciel, sans le brouillard, sans le
bloom ; le chemin canvas ; la scène seule une dernière fois.

Avec `&start=clean`, le jeu démarre avec son Sky, son Weather et son Volume **coupés avant la
première image** : son canvas n'a jamais dessiné l'atmosphère. Puis :

1. la scène seule, sur ce canvas intact ;
2. chaque partie activée seule — ciel, voile des nuages, brouillard, vignette, étalonnage, bloom —
   mesurée, coupée, et **la scène seule mesurée de nouveau** : si un navigateur renonce à la carte
   graphique pour ce canvas après une opération, c'est après cette partie que la scène seule
   devient plus lente ;
3. toute l'atmosphère : le moteur laissé à lui-même (avec le chemin gardé), les calques de la page,
   le chemin canvas, puis le chemin canvas avec une partie retirée à la fois ;
4. la scène seule une dernière fois. La scène retrouve ensuite ses réglages.

Sans `&bench=1`, la même adresse est simplement la vitrine jouable.

`npm run test:bench:browser` (Chrome, rendu logiciel) : la vitrine 2D hébergée démarre par son
menu et tourne (125 objets, heure du Sky) ; le banc d'essai fait toutes ses mesures, affiche son
rapport, rend au moteur son propre choix et rétablit l'atmosphère ; idem pour la vitrine 3D. Sur
cette machine sans carte graphique : 60 images par seconde pour la scène seule, 23 avec toute
l'atmosphère (chemin canvas gardé).

### Premiers rapports en jeu réel (première version du banc : cinq mesures)

Vitrine 2D, 125 objets, plein écran (1920 × 919 dans Firefox, 1912 × 914 dans Edge), même machine.
Images par seconde, et script du rendu par image entre parenthèses.

| | Sans atmosphère | Moteur laissé à lui-même | Canvas | Calques de la page | Carte graphique puis recopie |
| --- | --- | --- | --- | --- | --- |
| Edge 158 | 60 (4,3 ms) | 60 (4,4 ms), canvas gardé | 60 (4 ms) | 60 (4,7 ms) | 60 (8,4 ms) |
| Firefox 149 | 59 (10,2 ms) | 13 (69 ms), canvas gardé | 14 (66,1 ms) | 14 (63,8 ms) | 13 (70,9 ms) |

Lecture.

- **Le problème de Firefox est réel, en jeu** : 13 à 14 images par seconde avec l'atmosphère de la
  vitrine, 59 sans. Dans Edge l'atmosphère coûte 0,1 ms.
- **Les trois chemins sont égaux dans Firefox** : le coût n'est donc pas dans le post-traitement,
  et le chemin des calques n'y change rien pour cette scène.
- Hypothèse à vérifier : Firefox dessine ce canvas sur le processeur — peut-être parce qu'une
  opération de l'atmosphère lui fait abandonner la carte graphique pour tout le canvas. La scène
  d'essai de la page de diagnostic allait dans ce sens (rapide opération par opération sur un canvas
  neuf, lente dès que tout est réuni). Rien n'est prouvé.

### Firefox, partie par partie (démarrage sans atmosphère, 1920 × 919)

| Mesure | Images par seconde | Script du rendu | Scène seule ensuite |
| --- | --- | --- | --- |
| Scène seule, canvas intact | 53 | 7,5 ms | |
| Ciel seul | 45 | 12,8 ms | 57 · 6 ms |
| Voile des nuages seul | 60 | 5,7 ms | 60 · 5 ms |
| Brouillard seul | 60 | 5 ms | 60 · 4,9 ms |
| Vignette seule (canvas) | 57 | 5,7 ms | 60 · 5,3 ms |
| Étalonnage seul (canvas) | 20 | 5,4 ms | 60 · 4,8 ms |
| Bloom seul (canvas) | 36 | 18,6 ms | 60 · 6,1 ms |
| Tout, moteur laissé à lui-même (calques gardés) | 31 | 13 ms | |
| Tout, calques de la page | 30 | 13,1 ms | |
| Tout, chemin canvas | 14 | 63 ms | |
| Tout sauf le ciel / le brouillard / la vignette (canvas) | 14 / 13 / 15 | 61 / 69 / 60 ms | |
| Tout sauf le bloom (canvas) | 16 | 12,5 ms | |
| Tout sauf l'étalonnage (canvas) | 27 | 29,8 ms | |
| Scène seule, à la fin | 59 | 5,2 ms | |

Lecture.

- **La scène seule reste à 60 images par seconde après chaque partie** : Firefox n'abandonne pas la
  carte graphique en cours de jeu. L'hypothèse précédente est écartée pour ce cas.
- **Trois parties coûtent, prises seules** : l'étalonnage par filtre du canvas (20 images par
  seconde, alors que le script ne voit rien : le coût est payé après le dessin), le bloom du chemin
  canvas (36), le ciel (45). Nuages, brouillard et vignette ne coûtent rien.
- **Les calques de la page doublent la cadence** (30 contre 14 par le canvas) et le moteur les
  choisit seul. Ils ne tiennent pas encore 60.
- **Le démarrage compte** : dans le rapport précédent, où l'atmosphère était dessinée dès la première
  image, tout plafonnait à 13-14, calques et scène seule (10 ms) compris ; ici, où elle n'arrive
  qu'une fois la scène affichée, la scène seule est à 60 et les calques à 30. Deux mesures, une
  seule différence de protocole : c'est un indice fort, pas une preuve.

Décision : un jeu construit (exporté, ou joué depuis le site) dessine ses premières images sans son
atmosphère, 45 au moins et tant que ses sprites se chargent (`js/core/atmosphere-hold.js`).
L'éditeur n'est pas concerné.

### Firefox, démarrage comme un joueur, avec la retenue de 45 images

| Mesure | Images par seconde | Script du rendu |
| --- | --- | --- |
| Toute l'atmosphère, moteur laissé à lui-même (canvas gardé) | 10 | 87,5 ms |
| Scène seule (atmosphère coupée) | 48 | 13,4 ms |
| Calques : tout / sans le ciel / sans le brouillard / sans le bloom | 13 / 14 / 15 / 20 | 68 / 63,4 / 59,8 / 41,6 ms |
| Chemin canvas, tout | 11 | 82,8 ms |
| Scène seule, à la fin | 45 | 14,7 ms |

**La retenue de 45 images ne suffit pas.** Démarré comme un joueur, le jeu est de nouveau dans le
mauvais régime : la scène seule elle-même coûte 13 ms de script (5 dans le rapport précédent), et
aucun chemin ne dépasse 20 images par seconde. Quelque chose, au démarrage, met ce canvas dans un
état lent pour toute la partie ; ce n'est ni établi ni corrigé. La retenue reste dans le moteur
(sans effet mesuré ailleurs) en attendant de savoir quelle forme de démarrage évite cet état.

### Plusieurs démarrages, une page rechargée pour chacun

`play.html?game=vitrine-2d&bench=1&start=matrix` essaie six démarrages, chacun sur une page
rechargée (les lignes déjà mesurées voyagent dans l'adresse) : retenue de 45 images ; retenue de
300 ; retenue de 300 puis le ciel seul deux secondes avant le reste ; calques de la page dès la
première image ; ciel et brouillard sans post-traitement ; retenue de 45 de nouveau, pour voir si le
résultat est stable. Après chaque démarrage : toute l'atmosphère, puis la scène seule.

Dans Chrome (rendu logiciel) les six démarrages donnent la même chose : 21 à 24 images par seconde
avec toute l'atmosphère, 60 pour la scène seule (4 à 5 ms).

### Les six démarrages dans Firefox 149 (1920 × 919)

| Démarrage | Toute l'atmosphère | Chemin | Scène seule ensuite |
| --- | --- | --- | --- |
| Retenue de 45 images | 12 images/s · 76,8 ms | canvas gardé | 55 · 11,9 ms |
| Retenue de 300 images | 29 · 14,3 ms | calques gardés | 60 · 5,6 ms |
| Retenue de 300 images, ciel seul 2 s, puis tout | 30 · 15,1 ms | calques gardés | 58 · 6,3 ms |
| Retenue de 45 images, calques dès la première image | 29 · 15,3 ms | calques forcés | 60 · 5,5 ms |
| Retenue de 45 images, ciel et brouillard sans post-traitement | 60 · 5,7 ms | aucun | 60 · 5,2 ms |
| Retenue de 45 images, de nouveau | 14 · 65,8 ms | calques gardés | 59 · 9,6 ms |

Lecture.

- **Le mauvais régime vient du chemin canvas du post-traitement utilisé pendant les premières
  secondes du canvas** : seuls les démarrages 1 et 6 (identiques, et concordants) l'utilisent tôt, et
  seuls eux sont lents pour toute la partie. Le même chemin canvas utilisé après 300 images ne
  fait aucun mal ; les calques dès la première image non plus.
- **Le ciel et le brouillard ne coûtent rien en jeu** : 60 images par seconde sans post-traitement.
- Dans le bon régime, les calques plafonnent à 30 images par seconde : ce qui reste à payer est dans
  le post-traitement des calques (étalonnage CSS, vignette, halo du bloom), partie non isolée ici.
- La cause dans Firefox n'est pas établie ; la règle qui l'évite, si.

Décisions (dans le moteur) :

- **Tant que le canvas d'un jeu construit est jeune** (360 images et 6 secondes), son
  post-traitement passe par les calques de la page dès qu'ils sont possibles, menu compris ; le
  chemin canvas n'y est jamais utilisé. Ensuite les calques sont gardés sans comparaison s'ils ont
  tenu la cadence d'un écran, sinon la comparaison habituelle a lieu.
- Le banc d'essai par défaut mesure, sur les calques, tout puis une partie retirée à la fois.

### Firefox 149 avec la règle du canvas jeune : le jeu lancé comme un joueur

| Mesure | Images par seconde | Script du rendu |
| --- | --- | --- |
| Toute l'atmosphère, moteur laissé à lui-même (calques gardés, sans comparaison) | 42 | 6,7 ms |
| Scène seule (atmosphère coupée) | 60 | 5,2 ms |
| Calques, tout | 47 | 6,8 ms |
| Calques sans le ciel / le brouillard / le bloom | 44 / 52 / 51 | 6,5 / 6,9 / 6,6 ms |
| Calques sans l'étalonnage / la vignette | 58 / 57 | 6,5 / 6,7 ms |
| Calques, halo du bloom en calque (variante retirée depuis) | 42 | 6 ms |
| Chemin canvas, tout | 14 | 58,3 ms |
| Scène seule, à la fin | 60 | 5,2 ms |

Lecture.

- **La règle du canvas jeune fonctionne** : un jeu lancé normalement est dans le bon régime (scène
  seule à 60 images par seconde, 5,2 ms) et tourne à **42 à 47 images par seconde avec toute son
  atmosphère, contre 10 à 14 avant**. Le temps le plus fréquent entre deux images est 16,7 ms, la
  cadence de l'écran ; une partie des images prend le double.
- Le moteur a gardé les calques sans jamais passer par le chemin canvas, qui reste à 14.
- **Firefox ne tient pas 60 pour autant.** Le script du rendu ne bouge pas (6,5 à 6,9 ms) quelle que
  soit la partie retirée : ce qui manque est payé après le dessin, par la page. Pas de coupable
  unique : sans étalonnage 58, sans vignette 57, sans brouillard 52, sans bloom 51.
- **Le halo du bloom en calque n'apporte rien** (42 contre 47) : la variante, construite et vérifiée
  dans Chrome, a été retirée du moteur.

### Edge et Chrome avec la règle du canvas jeune : deux rapports pris en même temps

Deux rapports ont suivi, lancés à 23 secondes d'écart sur la même machine, donc en concurrence
pour la même carte graphique ; celui d'Edge porte en plus la mention « onglet masqué ».

| | Moteur laissé à lui-même | Scène seule | Calques, tout | Chemin canvas |
| --- | --- | --- | --- | --- |
| Edge 158 (onglet masqué par moments) | 27 (un trou de 2 s ; 95 % des images sous 16,8 ms), calques gardés | 60 · 3,2 ms | 60 · 5,5 ms | 56 · 6 ms |
| Chrome 158 (en même temps qu'Edge) | 50, canvas gardé | 60 · 4,9 ms | 43 · 6 ms | 43 · 5,6 ms |

Ces deux rapports ne concluent pas : l'un mesure un onglet masqué, l'autre un navigateur qui partage
la carte avec un second banc d'essai (dans Chrome le chemin canvas lui-même tombe à 43, lui qui
tenait 60 seul). Rien n'y contredit les mesures précédentes — scène seule à 60 partout, calques à 60
dans Edge — mais **Edge reste à remesurer seul, onglet au premier plan**.

Depuis, le banc d'essai refait de lui-même toute mesure prise pendant que l'onglet était masqué
(trois fois au plus) et le dit dans sa dernière ligne.

### Edge 158 seul, onglet au premier plan, avec la règle du canvas jeune (1912 × 914)

| Mesure | Images par seconde | Script du rendu |
| --- | --- | --- |
| Toute l'atmosphère, moteur laissé à lui-même (calques gardés) | 60 (95 % des images sous 16,8 ms, au pire 16,9 ms) | 4 ms |
| Scène seule | 60 | 2,7 ms |
| Calques : tout, puis chaque partie retirée | 60 partout | 2,8 à 4,4 ms |
| Chemin canvas, tout | 60 | 3,2 ms |

Edge tient la cadence de l'écran sur tous les chemins ; la règle du canvas jeune y fait garder les
calques, sans rien coûter.

### Chrome 158 seul, onglet au premier plan, avec la règle du canvas jeune (1920 × 1009)

Rapport pris seul, mention « affiché du début à la fin ».

| Mesure | Images par seconde | Script du rendu |
| --- | --- | --- |
| Toute l'atmosphère, moteur laissé à lui-même (calques gardés) | 60 (95 % des images sous 17 ms, au pire 17,4 ms) | 4,7 ms |
| Scène seule | 60 | 3,3 ms |
| Calques : tout, puis chaque partie retirée | 60 partout | 3,2 à 3,8 ms |
| Chemin canvas, tout | 60 | 3,5 ms |
| Scène seule, à la fin | 60 | 2,9 ms |

Chrome se comporte comme Edge : cadence de l'écran sur tous les chemins, calques gardés par la règle
du canvas jeune, sans coût. Le rapport précédent de Chrome (43 à 50) venait bien du banc d'essai
d'Edge lancé en même temps.

État, vitrine 2D en jeu réel sur cette machine : **Chrome 60 images par seconde ; Edge 60 ;
Firefox 42 à 47** (10 à 14 avant la règle du canvas jeune). Safari non testé.
