# TextMesh Pro by WarLike — cadrage

Date : 13 décembre 2026 · État du moteur lu sur `main` @ `e0444da1`.
Document de cadrage : **aucun fichier du moteur n'est modifié**. Objectif fixé par le propriétaire : un équivalent du TextMesh Pro d'Unity, pour l'interface (Canvas, HUD, menus), le texte dans le monde 3D et le texte dans le monde 2D / 2.5D, avec texte net à toute taille, contour, ombre et lueur, balises de texte riche, espacement et mise en page.

## 1. Ce que le moteur sait faire aujourd'hui

| | Text Mesh (monde) | Texte d'interface (Canvas) |
|---|---|---|
| Fichier | `js/core/text-mesh.js`, dessiné par `js/core/viewport-3d-renderer.js` et `js/core/renderer.js` | `js/core/ui-layout-components.js` |
| Rendu | texte dessiné une fois dans une texture à 64 px par ligne, posé sur un quad | texte HTML et CSS |
| Netteté | floue dès que le texte est grand à l'écran | nette (le navigateur redessine) |
| Polices | 4 familles du système (Sans, Serif, Mono, Arrondie) | polices du projet (`fontAssets`, chargées par `FontFace`) |
| Styles | normal, gras, italique, gras italique | couleur, taille |
| Contour, ombre | aucun | contour et ombre approchés par 4 ombres décalées (`uiOutline`, `uiShadow`) |
| Lueur, biseau, dégradé | aucun | aucun |
| Texte riche | aucun | aucun |
| Espacement | interligne | aucun réglage d'espacement des lettres ni d'interligne (écart déjà relevé) |
| Débordement | aucun (32 lignes, 256 caractères par ligne au plus) | retour à la ligne, dépassement, troncature avec points de suspension |
| Taille automatique | non | non |
| Scripts | — | `Text`, `TMP_Text`, `TextMeshProUGUI` : `text`, `color`, `fontSize`, `SetText` |

Deux moteurs de texte différents coexistent donc, sans mise en page commune : un même texte ne se comporte pas de la même façon dans le monde et dans l'interface.

## 2. Ce que TextMesh Pro apporte, et l'écart

| Capacité TextMesh Pro | Monde | Interface |
|---|---|---|
| Polices en champ de distance (SDF) : net à toute taille | absent | sans objet aujourd'hui (HTML), nécessaire si le rendu est unifié |
| Font Asset : atlas, atlas dynamique, polices de repli | absent | partiel (polices du projet) |
| Matériau : face, contour, ombre portée (underlay), lueur, biseau | absent | contour et ombre approchés |
| Balises : `<b> <i> <u> <s> <color> <size> <font> <align> <cspace> <line-height> <indent> <sub> <sup> <mark> <uppercase> <sprite> <link>`… | absent | absent |
| Espacement : caractères, mots, lignes, paragraphes ; crénage | interligne seul | absent |
| Alignement horizontal et vertical, justifié, marges | 3 alignements, 9 ancres | partiel |
| Retour à la ligne et débordement : dépassement, points de suspension, masque, troncature, pages, liaison | absent | 3 modes sur 6 |
| Taille automatique (minimum, maximum) | absent | absent |
| Dégradé de couleur par sommet, couleur par caractère | absent | absent |
| Affichage progressif (`maxVisibleCharacters`), informations de mise en page (`textInfo`, `GetPreferredValues`) | absent | absent |
| Images en ligne (Sprite Asset), liens cliquables | absent | absent |
| Feuilles de style, préréglages de matériau | absent | absent |
| `TMP_InputField`, `TMP_Dropdown` | — | alias présents sur les composants existants |

## 3. Principe proposé

1. **Un seul moteur de mise en page**, pur et testable sans navigateur : il lit le texte et ses balises, mesure les glyphes, coupe les lignes, aligne, espace, gère le débordement et la taille automatique, et rend une liste de glyphes placés. Monde et interface l'utilisent tous les deux.
2. **Un Font Asset WarLike** : atlas en champ de distance fabriqué dans le navigateur à partir d'une police du projet, complété à la demande (atlas dynamique), avec polices de repli. Les `.asset` d'Unity ne sont pas importables : on importe la police (TTF, OTF, WOFF2) et on fabrique l'atlas.
3. **Un rendu SDF** partagé : un quad par glyphe, regroupés par atlas ; face, contour, ombre portée et lueur calculés dans le shader, donc nets à toute taille et sans texture supplémentaire.
4. **Un nouveau composant, sans toucher à l'ancien.** `Text Mesh` reste tel quel, et les textes d'interface existants gardent leur rendu actuel. Le nouveau composant s'ajoute à côté, avec une conversion proposée et jamais automatique (règle WL-COMPAT-001).
5. **Outil générique** : aucun texte ni style propre à un jeu dans le moteur (règle WL-ENGINE-001). Ce n'est pas un genre : le gel WL-SCOPE-001 ne s'y oppose pas, mais ce n'est pas non plus une priorité structurelle. À confirmer par le propriétaire.

## 4. Découpage en lots

| Lot | Contenu | Fichiers du moteur | Validation |
|---|---|---|---|
| **TMP.01** Mise en page | Modèle de données du composant ; analyse des balises de base (`b i u s color size align cspace line-height`) ; mesure, retour à la ligne, alignements dont justifié, marges, espacements, débordement, taille automatique | nouveaux fichiers seulement | tests unitaires, aucun rendu |
| **TMP.02** Font Asset | Atlas SDF fabriqué dans le navigateur, atlas dynamique, polices de repli, cache, stockage dans le projet et dans l'export | nouveaux fichiers ; `game-project.js` pour l'enregistrement | tests unitaires, navigateur réel |
| **TMP.03** Rendu monde | Shader SDF : face, contour, ombre portée, lueur ; texte 3D et 2D / 2.5D ; tri, profondeur, regroupement des dessins | `viewport-3d-renderer.js`, `renderer.js` | navigateur réel 2D et 3D, Play, export Web, captures à plusieurs tailles |
| **TMP.04** Rendu interface | Même mise en page et mêmes effets dans le Canvas ; ancrages `RectTransform` ; masque | `ui-layout-components.js` et le rendu d'interface | navigateur réel, résolutions multiples, anciens projets inchangés |
| **TMP.05** Texte riche complet | Reste des balises, images en ligne, liens cliquables, feuilles de style, dégradés | fichiers de TMP.01 à 04 | tests unitaires et navigateur |
| **TMP.06** Scripts | `TMP_Text`, `TextMeshPro`, `TextMeshProUGUI` : `text`, `fontSize`, `color`, `alignment`, `enableAutoSizing`, `characterSpacing`, `lineSpacing`, `richText`, `maxVisibleCharacters`, `outlineWidth`, `outlineColor`, `GetPreferredValues`, `ForceMeshUpdate` ; WarScript, JavaScript, C# | `script-api-unity.js` et l'exécution des scripts | tests de scripts, Play et export |
| **TMP.07** Éditeur | Inspector à la manière d'Unity (texte, réglages principaux, matériau, options), fenêtre de création de Font Asset, préréglages, conversion depuis Text Mesh | `js/ui/` | navigateur réel, anciennes sauvegardes |
| **TMP.08** Certification | Performance (1 000 étiquettes), mémoire des atlas, export Web, mesures sur GPU matériel | aucun de plus | rapport de certification |

Ordre conseillé : TMP.01 et TMP.02 d'abord, parce qu'ils n'ajoutent que des fichiers nouveaux et ne croisent aucune PR ouverte. TMP.03 touche `viewport-3d-renderer.js`, que la PR #774 modifie : il doit attendre sa fusion.

## 5. Ce qui ne sera pas identique à Unity

- Les Font Assets, Sprite Assets et matériaux d'Unity ne s'importent pas tels quels ; les réglages portent les mêmes noms mais les fichiers sont ceux de WarLike.
- Le biseau et l'éclairage du texte sont à placer après le reste : peu utilisés, coûteux.
- Les scripts couvrent les propriétés courantes, pas l'intégralité de l'API `TMP_Text` (`textInfo` détaillé, événements de modification du maillage).
- Le rendu en champ de distance à un seul canal arrondit légèrement les angles vifs sur les très grandes tailles ; un atlas multicanal est une amélioration possible, pas un prérequis.

## 6. Décisions attendues du propriétaire

1. Qui implémente : Claude sur des branches dédiées, ou ChatGPT à partir de ce cadrage.
2. Feu vert pour TMP.01 et TMP.02 (fichiers nouveaux uniquement) avant la fusion de la PR #774.
3. Le texte d'interface passe-t-il au rendu SDF (unification complète), ou garde-t-il le rendu HTML avec la nouvelle mise en page et de nouveaux effets CSS ? Le premier donne un rendu identique partout ; le second est plus court et garde la sélection et l'accessibilité du navigateur.
4. Priorité entre ce chantier et la suite de MESHY.AN.01.
