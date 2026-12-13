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
