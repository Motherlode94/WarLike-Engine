# Diagnostic du navigateur

`diagnostic.html` (et son script `diagnostic.js`), à la racine du site : une page à ouvrir à la main dans n'importe quel navigateur
(Edge, Firefox, Safari, téléphone) pour savoir ce que **ce navigateur et cette carte graphique**
font des parties du moteur qui en dépendent. Elle tourne seule en quelques secondes et produit un
rapport à copier.

Elle n'ouvre aucun projet, n'écrit rien dans le stockage du navigateur et ne demande rien hors du
site : elle charge des modules du moteur et les exerce.

| Partie | Ce qui est vérifié |
| --- | --- |
| Navigateur | Agent, écran, densité, cœurs (information). |
| Carte graphique | Nom du rendu WebGL (carte réelle ou rendu logiciel), limites ; shader du ciel compilé, ciel de midi, soleil, ciel de minuit ; shaders du post-traitement compilés, saturation −100, filtre rouge, vignette. |
| Canvas 2D | Présence des filtres du canvas ; scène sans composant inchangée ; saturation, filtre de couleur, exposition, teinte, bloom ; brouillard aux trois modes comparé aux formules ; vignette ; ciel de midi et de nuit, lune, voile de nuit ; nuages et brouillard de la météo. |
| Jeu | Chaîne de la simulation jusqu'à l'objectif, chronologie de la zone du Battle Royale, règle du saut sur la tête. |
| Vitesse | Onglet affiché ou non ; images par seconde de la page ; coût d'une passe d'atmosphère 2D en 1280 × 720, puis de chaque effet séparément. |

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
moteur garde le canvas. **Le résultat dans Firefox et dans Edge sur une vraie carte reste à lire
dans un nouveau rapport.**
