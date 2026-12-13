# TMP.03 — Rendu du texte Text Pro (2D, 2.5D, 3D) — preuves

Le composant `textMeshPro` est dessiné par le moteur : même mise en page (`text-pro-layout.js`), même ombrage (`text-pro-raster.js` : face, contour, ombre portée, lueur), mêmes polices et même atlas SDF dans la scène 2D (y compris 2.5D, qui passe par le rendu 2D), le viewport 3D et le jeu exporté. Les anciens composants (`textMesh`, textes de Canvas) ne sont ni lus ni modifiés.

## Principe retenu (et ce qu'il n'est pas)
Le texte est ombré **sur le processeur** par le rasteriseur de référence de TMP.02, puis conservé comme image par apparence et par palier de taille (puissances de deux) ; la scène 2D la dessine, le viewport 3D la téléverse en texture sur un quad. Rien n'est refait tant que le texte, le matériau ou le palier de taille ne changent pas. **Ce n'est pas un shader GPU par glyphe** : le texte reste net à son palier de taille et est rééchantillonné entre deux paliers. Le shader GPU et le regroupement des appels de rendu restent à faire (TMP.08, mesures sur GPU matériel).

## Résultats (Chromium sans écran, rendu logiciel, polices du système)
| Test | Résultat |
|---|---|
| `scripts/test-tmp03-render-browser.mjs 2d` (éditeur, Play) | 14 vérifications OK |
| `scripts/test-tmp03-render-browser.mjs 3d` (éditeur, Play) | 14 vérifications OK |
| `scripts/test-tmp03-export-browser.mjs 2d` (jeu exporté, rechargement) | 4 OK |
| `scripts/test-tmp03-export-browser.mjs 3d` (jeu exporté, rechargement) | 4 OK |
| `node --test tests/text-pro-render.test.mjs` | 8/8 |

Vérifié à l'écran : accents (« éàüç »), balises riches (gras, italique, couleur), arabe et hébreu en droite à gauche, contour, ombre portée, lueur ; aucune reconstruction tant que rien ne change ; une reconstruction par changement de texte ; affichage progressif (`maxVisibleCharacters`) sans croissance de l'atlas ; 300 libellés changeants : 96 apparences au plus en cache, une page d'atlas ; dernière construction ≈ 15 ms.

![2D](tmp03-2d.png)
![3D](tmp03-3d.png)

## Limites non validées
- Pas de mesure sur une vraie carte graphique ; rendu logiciel seulement.
- Pas de comparaison d'image à image avec TextMesh Pro d'Unity.
- Le texte 3D utilise un palier de résolution fixe (2 pixels par unité de mise en page) : net de près jusqu'à un certain point, pas de palier selon la distance.
- 2.5D : le texte passe par le rendu 2D de la scène ; pas de test dédié au tri de profondeur avec des objets 2.5D.
- Pas encore de prise en charge dans le Canvas d'interface (TMP.04), de composant dans l'Inspector (TMP.07) ni d'API de script (TMP.06).
- Les sauvegardes et projets existants ne contiennent pas `textMeshPro` : aucun changement pour eux (aucune migration, aucune donnée réécrite).
