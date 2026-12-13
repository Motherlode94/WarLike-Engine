# TextMesh Pro by WarLike — référence

Cadrage et découpage en lots : [textmesh-pro-warlike-cadrage.md](textmesh-pro-warlike-cadrage.md).
Ce document décrit ce qui est livré, lot par lot. Tant que TMP.03 et TMP.04 ne sont pas livrés, rien de ce qui suit n'est branché sur le rendu : aucun projet existant ne change de comportement.

## TMP.01 — Moteur de mise en page (livré, non branché)

Fichiers nouveaux, sans DOM ni rendu, testés sous Node par `tests/text-pro-layout.test.mjs` :

| Fichier | Rôle |
|---|---|
| `js/core/text-pro-rich-text.js` | lecture des balises |
| `js/core/text-pro-bidi.js` | texte bidirectionnel (droite à gauche) |
| `js/core/text-pro-layout.js` | mise en page : `layoutTextPro`, `preferredTextProSize` |
| `js/core/text-pro-component.js` | modèle du composant `textMeshPro`, conversion explicite depuis Text Mesh |

Aucun fichier existant du moteur n'est modifié : le composant n'est pas encore proposé dans l'éditeur, ni dessiné.

### Mise en page

`layoutTextPro(texte, réglages, polices)` rend les glyphes placés, les traits (souligné, barré, surlignage), les zones de liens, les lignes et les informations de texte. Toutes les longueurs sont dans l'unité de `fontSize` ; l'origine est en haut à gauche du rectangle, y vers le bas, et le `y` d'un glyphe est sa ligne de base.

- **Retour à la ligne** : aux espaces, après un trait d'union, entre idéogrammes, au trait d'union conditionnel (affiché seulement s'il coupe) ; un mot plus long que la ligne est coupé entre caractères ; l'espace insécable et `<nobr>` l'empêchent.
- **Alignement** : gauche, centre, droite, justifié, justifié forcé ; vertical : haut, milieu, bas, ligne de base, hauteur des capitales ; marges ; retrait.
- **Espacement** : caractères, mots, lignes, paragraphes (en centièmes d'em, comme TextMesh Pro) ; crénage par paires, désactivable.
- **Débordement** : dépassement, points de suspension, troncature, masque (rectangle de découpe), pages.
- **Taille automatique** entre un minimum et un maximum ; les tailles relatives (`<size=150%>`) suivent.
- **Affichage progressif** : `maxVisibleCharacters`, `maxVisibleWords`, `maxVisibleLines`. Les caractères masqués gardent leur place ; l'ordre est celui de la lecture, y compris de droite à gauche.
- **Informations** : nombre de caractères, de caractères visibles, d'espaces, de mots, de lignes, de pages, de liens ; débordement ; taille préférée (`preferredTextProSize`).

### Unicode

- Un « caractère » est un groupe de graphèmes : une lettre et son accent combinant, une séquence d'émojis, un drapeau comptent pour un.
- **Droite à gauche** : hébreu, arabe et écritures apparentées, nombres, ponctuation neutre, parenthèses appariées et inversées. C'est un sous-ensemble de l'algorithme bidirectionnel d'Unicode : les incorporations et isolats explicites sont ignorés.
- **Écritures à lettres liées** (arabe, syriaque, écritures indiennes, birman, khmer, mongol) : un mot est mesuré et dessiné d'un seul bloc, pour que la police compose elle-même ses liaisons et ligatures. Conséquence : l'affichage progressif y avance mot par mot, pas lettre par lettre.
- La coupure de ligne suit des règles simples, pas l'algorithme complet d'Unicode (UAX #14) : pas de césure automatique, pas de règles propres au thaï.

### Balises reconnues

`<b>` `<i>` `<u>` `<s>` `<color=#rrggbb|#rrggbbaa|nom>` `<alpha=#aa>` `<size=24|150%|1.5em|+4>` `<align=left|center|right|justified|flush>` `<cspace=…>` `<line-height=…>` `<br>` `<nobr>` `<noparse>` `<sub>` `<sup>` `<uppercase>` `<allcaps>` `<lowercase>` `<smallcaps>` `<mark=#rrggbbaa>` `<link="id">` `<font="nom">` `<indent=…>` `<space=…>` `<voffset=…>`.

Comme dans TextMesh Pro, une balise inconnue ou mal formée reste affichée telle quelle. À venir en TMP.05 : `<sprite>`, `<style>`, `<gradient>`, `<pos>`, `<margin>`, `<rotate>`, `<width>`.

### Composant `textMeshPro`

`defaultTextMeshPro()`, `normalizeTextMeshPro()` (toujours complet, jamais d'exception, l'entrée n'est pas modifiée), `textMeshProLayout()`. Le matériau (face, contour, ombre portée, lueur) est décrit ici et sera lu par le rendu de TMP.03.

`convertTextMeshToPro(textMesh)` rend les réglages Text Pro équivalents à un Text Mesh, sans rien écrire : la conversion est un geste explicite de l'utilisateur (TMP.07). Le texte converti garde `richText: false`, puisque Text Mesh n'interprétait pas les balises.

### Limites connues

- Budgets : 20 000 caractères par texte, 2 000 lignes, 64 niveaux d'imbrication de balises.
- Le crénage s'applique entre deux caractères de même police et de même taille ; pas entre un caractère et un bloc de lettres liées.
- La justification étire les espaces ; une ligne sans espace reste alignée au début.

## TMP.02 — Font Assets dynamiques, champs de distance et atlas (livré, non branché)

Fichiers nouveaux ; aucun fichier existant du moteur n'est modifié, hormis `runtime-files.json` (régénéré) et le commentaire et la valeur par défaut du contour dans `text-pro-component.js` (fichier de TMP.01).

| Fichier | Rôle |
|---|---|
| `js/core/text-pro-sdf.js` | image d'un glyphe → champ de distance signé (`coverageToSdf`) |
| `js/core/text-pro-atlas.js` | atlas dynamique : rangement, pages, mémoire, nettoyage |
| `js/core/text-pro-font-file.js` | lecture d'un fichier de police : format, noms, métriques, liste des caractères |
| `js/core/text-pro-font-asset.js` | Font Asset dynamique et registre de polices avec polices de repli |
| `js/core/text-pro-raster.js` | rendu de référence sur processeur (face, contour, ombre, lueur, soulignés, masque) |

### Font Asset

- **Dynamique** : un glyphe est dessiné par le navigateur à la taille d'échantillonnage (64 px par défaut), converti en champ de distance (marge de 8 px) et rangé dans l'atlas la première fois qu'il est demandé. Rien n'est précalculé, aucun jeu de caractères n'est à choisir d'avance.
- **Mesures et crénage** : viennent du navigateur, donc de la police elle-même (tables `kern` et GPOS). La largeur mise en page est identique à celle du navigateur.
- **Écritures à lettres liées** : un mot entier est une seule image dans l'atlas, composée par la police (arabe : liaisons exactes).
- **Polices de repli** : `fonts.setFallbacks([...])`. Pour chaque caractère, la première police qui le contient est retenue.
- **Gras et italique** : la vraie face est utilisée si elle est déclarée (`bold`, `italic`, `boldItalic`) ; sinon le gras est épaissi par le champ de distance et l'italique incliné au rendu (`syntheticBold`, `syntheticItalic`).
- **Fournisseur de polices** : `createTextProFonts(...)` s'utilise directement comme troisième argument de `layoutTextPro`.

### Import TTF, OTF, WOFF, WOFF2

`inspectFontFile(octets)` valide le fichier et refuse tout ce qui n'est pas une police, avec un motif.

| Format | Noms et métriques | Liste des caractères |
|---|---|---|
| TTF, OTF | lus dans le fichier | exacte (table `cmap`) |
| WOFF | lus après décompression | exacte |
| WOFF2 | non lus (tables compressées en Brotli) | **mesurée** dans le navigateur, caractère par caractère |

Le chargement dans le navigateur passe par `FontFace` ; il sera branché sur le gestionnaire d'assets en TMP.04/TMP.05.

### Atlas

- Pages carrées d'un octet par pixel (1024 px par défaut, soit 1 Mio par page), rangement par étagères, gouttière entre glyphes.
- `stats()` : pages, octets, glyphes, taux de remplissage, évictions. `trim({olderThan})` retire les glyphes inutilisés depuis N images et recompacte ; un glyphe retiré est régénéré à la demande.
- `revision` change à chaque modification d'une page : le renderer (TMP.03) saura quand renvoyer la texture. Un atlas partagé entre polices = une seule texture, donc un seul appel de rendu par matériau.

### Matériau

Lu par `shadeTextProSample` — c'est la formule que le shader de TMP.03 reprendra telle quelle.

- Face : couleur, opacité, dilatation, adoucissement. Contour : couleur, épaisseur. Ombre portée (underlay) : décalage, dilatation, adoucissement. Lueur : distance extérieure et intérieure, puissance.
- **Épaisseur du contour, dilatation, adoucissement et lueur vont de 0 à 1, en part de la portée du champ de distance** (marge ÷ taille d'échantillonnage = 0,125 em par défaut), comme dans TextMesh Pro. Un contour de 1 mesure 0,125 em, moitié dehors, moitié dedans. Les décalages d'ombre sont en em.

### Vérifications

- `tests/text-pro-font-asset.test.mjs` (9 tests, sous Node, toile simulée) : précision du champ de distance, atlas, lecture des fichiers (TTF, OTF, WOFF construits par le test, WOFF2, fichiers invalides), Font Asset, repli, faces synthétiques, atlas plein, matériau, rendu.
- `scripts/test-tmp02-font-asset-browser.mjs` (Chromium réel, vraies polices) : voir [validation/tmp02](validation/tmp02/README.md).

### Limites connues

- Champ de distance à un canal : les angles vifs s'arrondissent légèrement en très fort grossissement (au-delà d'environ 8 fois la taille d'échantillonnage). Un champ multicanal (MSDF) demanderait les contours vectoriels, donc un lecteur de `glyf`/`CFF` : non prévu avant TMP.08.
- Effets limités à la portée du champ : contour, lueur et adoucissement ne dépassent pas 0,125 em avec les réglages par défaut. Augmenter `spread` élargit la portée et la place prise dans l'atlas.
- Génération : environ 4,6 ms par glyphe sur la machine de test (rendu logiciel). Un dialogue ordinaire ne se voit pas ; un grand texte en idéogrammes affiché d'un coup, si. Étalement sur plusieurs images à prévoir en TMP.03.
- Couverture d'un WOFF2, et de toute police sans fichier fourni (police système), mesurée et non lue : fiable pour les écritures courantes, approximative pour les caractères rares (zone privée, symboles).
- Émojis en couleur : dessinés en silhouette (le champ de distance n'a pas de couleur). Sprites en ligne prévus en TMP.06.
- Fonctionnalités OpenType choisies à la main (variantes stylistiques, petites capitales réelles) : non exposées.
- Le rendu de référence sert aux tests et aux preuves ; il n'est pas fait pour l'affichage en temps réel.

## TMP.05 — Texte riche complet, partie moteur de texte (livré, non branché)

Livré avant TMP.03 et TMP.04 parce que cette partie ne touche aucun fichier du renderer ni de l'interface. Reste à faire dans TMP.05 quand le rendu existera : le clic réel sur un lien dans Play (la zone est calculée, il manque le pointeur) et le chargement des images d'un Sprite Asset.

| Fichier | Changement |
|---|---|
| `js/core/text-pro-rich-text.js` | balises `<gradient>`, `<style>`, `<sprite>`, `<mspace>` ; feuille de styles |
| `js/core/text-pro-layout.js` | quatrième argument `ressources` ; dégradés, images en ligne, chasse fixe |
| `js/core/text-pro-query.js` (nouveau) | lien, ligne et caractère sous un point |
| `js/core/text-pro-component.js` | `colorGradient`, `styleSheet`, `spriteAsset` |
| `js/core/text-pro-raster.js` | dessin des dégradés et des images en ligne |

### Balises ajoutées

- `<gradient=#début,#fin>` (horizontal), `<gradient=#début,#fin,vertical>`, `<gradient="nom">` (dégradé nommé du projet). Le dégradé s'applique à chaque caractère, comme dans TextMesh Pro, et remplace sa couleur. Le composant a aussi un dégradé général à quatre coins (`colorGradient`) ; une balise l'emporte.
- `<style="nom">…</style>` : styles intégrés `H1` `H2` `H3` `C1` `C2` `C3` `Quote` `Link` `Title` `Normal`, plus ceux du projet (`styleSheet` : `{nom:{open,close}}`). Un style du projet remplace un style intégré de même nom. Un style ne peut pas en appeler un autre.
- `<sprite name="piece">`, `<sprite=3>`, avec `tint=1` (prend la couleur du texte) ou `color=#rrggbb`. L'image compte pour un caractère : elle prend sa place sur la ligne, suit le retour à la ligne, la taille, l'affichage progressif, les liens. Une image inconnue garde un carré d'un em et est signalée (`missing`).
- `<mspace=0.6em>` : chasse fixe (compteurs, scores, heures), caractère centré dans sa case, crénage coupé.

### Ressources

`layoutTextPro(texte, réglages, polices, {styles, gradients, sprites})`. `sprites.metrics({name,index})` donne la taille de l'image en em. Sans ce quatrième argument, tout se comporte comme avant.

### Questions à une mise en page

`textProLinkAt(mise en page, x, y)`, `textProLineAt`, `textProCharacterAt` (avec `visibleOnly` pour l'affichage progressif). Un lien coupé en fin de ligne a une zone par ligne ; un lien caché par le masque ne répond pas.

### Vérifications

- `tests/text-pro-rich-extras.test.mjs` : 7 tests. Suite complète : 2689/2689.
- Chromium réel (même script que TMP.02, trois vérifications ajoutées, 15 au total, PASS) : [validation/tmp05](validation/tmp05/README.md).

### Non repris de TextMesh Pro dans ce lot

`<pos>`, `<margin>`, `<width>`, `<rotate>`, `<font-weight>`, `<line-indent>`, dégradé à transparence par coin, sprites animés. Ces balises restent affichées telles quelles.
