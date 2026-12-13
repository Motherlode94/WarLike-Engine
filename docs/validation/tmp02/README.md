# TMP.02 — Font Assets dynamiques : preuves

Lot non branché sur le rendu du moteur : ces preuves portent sur les modules seuls, dans un vrai navigateur. La certification dans Editor, Play et l'export Web viendra avec TMP.03 et TMP.04.

## Reproduire

```
node --test tests/text-pro-font-asset.test.mjs tests/text-pro-layout.test.mjs
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm i --no-save playwright@1.62.1
pip install fonttools brotli        # pour fabriquer les copies WOFF et WOFF2 de la police TTF
WARLIKE_CHROMIUM=/chemin/vers/chrome node scripts/test-tmp02-font-asset-browser.mjs
```

Le script prend des polices installées sur la machine (Inter OTF, DejaVu Sans TTF, Noto Sans CJK) ou celles indiquées par `TEXT_PRO_FONT_OTF`, `TEXT_PRO_FONT_OTF_BOLD`, `TEXT_PRO_FONT_TTF`, `TEXT_PRO_FONT_CJK`. Aucune police n'est ajoutée au dépôt. Un format qui ne peut pas être fabriqué est signalé « non exécuté », jamais compté comme réussi.

## Résultat

Chromium 158.0.8127.107 sans écran, rendu logiciel. **PASS, 12 vérifications, aucune non exécutée.** Détail chiffré : [report.json](report.json).

| Vérification | Mesure |
|---|---|
| Import OTF et TTF | Inter : 2857 caractères ; DejaVu Sans : 5918 ; fichier quelconque refusé |
| Import WOFF | même liste de caractères que le TTF d'origine |
| Import WOFF2 | accepté, mêmes largeurs que le TTF ; couverture mesurée |
| Crénage | largeur 1002,7 = navigateur 1002,7 (1060,0 sans crénage) |
| Accents et caractères internationaux | 50 glyphes, aucun manquant |
| Hébreu | police de repli, de droite à gauche |
| Arabe | 231,2 = navigateur 231,2 (296,7 en lettres isolées) |
| Idéogrammes | police de repli, 3 lignes |
| Gras, italique | vraie face grasse ; italique synthétique signalé |
| Fidélité à 64 px | 1,4 % d'écart moyen d'opacité avec le dessin direct du navigateur |
| Netteté agrandi 8 fois | bord de 1 pixel, contre 13 pour la même lettre en texture |
| Atlas | 130 images, 1 page, 1,0 Mio ; nettoyage à 5 images puis régénération |

Unitaires : 20/20 sur les deux fichiers de texte ; suite complète 2682/2682.

## Planche

![Planche TMP.02](panels.jpg)

Rendue par `rasterizeTextPro` à partir de l'atlas : balises, matériaux, tailles de 10 à 96 px depuis un seul atlas à 64 px, droite à gauche, arabe, idéogrammes, affichage progressif, points de suspension, taille automatique, page d'atlas.
