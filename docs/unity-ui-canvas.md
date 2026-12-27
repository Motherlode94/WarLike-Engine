# Canvas et interface du jeu, comme dans Unity (2D et 3D)

## Créer une interface

**GameObject > UI > Button** (ou Text, Image, Slider…) fonctionne même sans Canvas : comme Unity, WarLike crée un **Canvas** et un **EventSystem**, puis place l’élément sous le Canvas. Un élément créé quand un objet UI est sélectionné devient son enfant.

## La vue à plat du Canvas (projets 2D et 3D)

Créer ou sélectionner un élément UI ouvre le Canvas **à plat dans la vue Scène**, même dans un projet 3D. Sélectionner un objet de la scène, ou « ⬡ Vue 3D », y revient ; « ▭ Canvas 2D » rouvre l’interface.

- Le cadre blanc est l’écran du joueur. La liste choisit sa taille : celle du Canvas, 1920 × 1080, 1366 × 768, 2560 × 1080, 1024 × 768, téléphone, ou celle de la vue Jeu. Ce choix sert à vérifier les ancres : rien n’est écrit dans le projet.
- **Molette** : zoom sous le pointeur. **Clic milieu ou droit, outil Main (Q)** : déplacer la vue. **F** : cadrer l’élément, ou tout le Canvas. « 👁 Scène » laisse voir la scène derrière.
- **Glisser** déplace (alignement sur les bords et centres du parent et des voisins ; Ctrl pendant le geste : libre ; Shift : un seul axe). **Poignées** : redimensionner (Shift : garder les proportions, Alt : autour du centre). **Rond au-dessus** : tourner (Shift : par 15°). **Flèches** : 1 pixel, 10 avec Shift. **Shift ou Ctrl + clic** : plusieurs éléments.
- **Double-clic** sur un texte ou un bouton : écrire sur place (Entrée valide, Échap annule). **Clic droit** : ajouter un élément, écrire, mettre devant ou derrière, copier, supprimer.
- **Glisser une image** de la bibliothèque, ou un fichier PNG, JPG ou WebP de l’ordinateur, sur une Image, une Raw Image, un Button ou un Panel la remplace ; ailleurs sur le Canvas, une nouvelle Image est créée. L’Inspector propose aussi « 🖼 Choisir une image », y compris dans un projet 3D. Une image de l’ordinateur est réduite pour tenir dans le projet (200 000 caractères).
- Un nouvel élément se place à côté des autres, sous le Canvas ou le Panel sélectionné. Un Text, un Button ou un Slider n’est pas un conteneur : l’élément créé devient son voisin.
- Un Canvas **World Space** se modifie dans la scène, ou à plat avec « ▭ Canvas 2D ».

## WarTextMesh

**GameObject > UI > WarTextMesh**, ou « ✨ Activer WarTextMesh » sur un Text ou un Button existant : le texte est dessiné par TextMesh Pro by WarLike, net à toutes les tailles.

- **Barre au-dessus du texte sélectionné** (Text, Button ou WarTextMesh) : police, taille, gras, italique, souligné, barré, alignement, couleur, fond. Police, souligné et barré activent WarTextMesh.
- **Inspector** : majuscules, taille automatique, dégradé, contour, ombre, lueur, espacement, texte riche (`<b>`, `<i>`, `<u>`, `<color=#ffcc00>`, `<size=150%>`…).
- Le texte, la taille, la couleur, le style et l’alignement restent dans `uiElement` : les scripts (`TMP_Text`, `Text`) ne changent pas. `uiTextPro` ne contient que les effets ; désactivé, le texte simple revient.

## La voir et la modifier dans la vue Scène

- L’interface est affichée pendant l’édition, en 2D et en 3D (case **UI** de la barre d’outils de la scène pour la masquer). Elle est inerte : aucun clic, aucun signal hors Play.
- **Outil Rectangle (T)** : clic sur un élément UI pour le sélectionner, glisser pour le déplacer ; les 8 poignées le redimensionnent (le coin opposé reste en place, **Alt** redimensionne autour du centre). Le pivot (cercle bleu), les ancres (triangles) et le rectangle du parent sont dessinés. Chaque glissement est une étape d’annulation.
- Les poignées tournent avec un élément tourné (le coin opposé reste en place) et suivent la perspective d’un Canvas World Space en 3D.
- Un enfant placé par un Layout Group n’a pas de poignées : ses valeurs sont pilotées par le groupe (l’Inspector le signale).

## Inspector · RectTransform

- **Anchor Presets** : le carré en haut à gauche ouvre la grille 4 × 4 (gauche / centre / droite / étiré × haut / milieu / bas / étiré). L’élément reste à sa place ; **Shift** (ou la case « Shift : pivot ») place aussi le pivot, **Alt** (ou « Alt : position ») place l’élément sur ses ancres — un axe étiré remplit alors son parent.
- **Pos X / Pos Y / Width / Height**, ou **Left / Right / Top / Bottom** sur un axe étiré, comme dans Unity.

## Canvas · Render Mode

| Mode | Rendu |
|---|---|
| Screen Space - Overlay | Par-dessus la vue, mis à l’échelle par le Canvas Scaler (mode des canvases existants). |
| Screen Space - Camera | En 3D : un plan à `Plane Distance` mètres devant la caméra, caché par les objets plus proches (limité à 90 % de la distance d’affichage de la caméra). En 2D : comme Overlay. |
| World Space | Un rectangle dans la scène : position et rotation du GameObject Canvas, taille = Size Delta de son RectTransform, `Échelle` mètres par pixel (0,01 par défaut). En 3D, dessiné dans la scène avec la profondeur (les objets devant le cachent) ; en 2D, trié avec les sprites par son `Sort Order` (comme un Order in Layer). Lisible quand son avant (+Z) s’éloigne de la caméra, comme dans Unity. Cliquable en Play. |

Les canvases Camera (3D) et World Space sont dessinés par le moteur de rendu (couleurs du Canvas, sans éclairage ni brouillard) ; une couche HTML transparente au-dessus reçoit les clics, le survol et la saisie. Comme le Graphic Raycaster d’Unity par défaut, un bouton caché par un objet 3D reste cliquable.

## Scripts (WarScript, API Unity)

```csharp
using UnityEngine;
using UnityEngine.UI;
using TMPro;

public class Menu : MonoBehaviour
{
    public Button play;
    public Slider volume;
    public TMP_Text title;
    public Image healthBar;

    void Start()
    {
        play.onClick.AddListener(OnPlay);
        volume.onValueChanged.AddListener(v => AudioListenerVolume(v));
        title.text = "Prêt";
    }

    void OnPlay() { title.text = "C’est parti"; healthBar.fillAmount = 1f; }
    void AudioListenerVolume(float v) { Debug.Log($"Volume {v}"); }
}
```

- Composants : `RectTransform` (anchoredPosition, sizeDelta, anchorMin/Max, pivot, rect, offsetMin/Max), `Canvas` (sortingOrder), `CanvasGroup` (alpha, interactable, blocksRaycasts), `Text` / `TMP_Text` / `TextMeshProUGUI` (text, color, fontSize, SetText), `Image` / `RawImage` (color, fillAmount, enabled), `Button`, `Toggle` (isOn), `Slider` (value, minValue, maxValue, wholeNumbers, normalizedValue), `Scrollbar`, `Dropdown` / `TMP_Dropdown` (value, ClearOptions, AddOptions), `InputField` / `TMP_InputField` (text, characterLimit), `ScrollRect`.
- Événements : `onClick`, `onValueChanged`, `onEndEdit` avec `AddListener(Methode)`, `AddListener(() => …)`, `AddListener(v => …)`, `RemoveListener`, `RemoveAllListeners`, `Invoke`. Changer `value` / `isOn` / `text` depuis un script, ou `onClick.Invoke()`, exécute les écouteurs immédiatement, comme Unity ; `SetValueWithoutNotify` ne les déclenche pas. Un clic ou une saisie du joueur est traité, comme par l’EventSystem d’Unity, au début de l’image suivante, avant les `Update`.
- **On Click ()** dans l’Inspector du Button : liste d’appels « objet + méthode publique d’un script (+ argument int, float, string ou bool) », exécutée à chaque clic en Play et dans le jeu exporté.
- Différence avec Unity : le texte d’un Button est porté par le Button lui-même ; `GetComponent<Text>()` et `GetComponentInChildren<Text>()` sur le bouton le renvoient.

## Compatibilité

Les canvases existants restent en Overlay et gardent leur rendu ; leurs données ne sont pas réécrites. La case **UI** de la vue Scène est une préférence d’affichage de l’éditeur (`warlike.sceneUi.v1`), jamais une donnée de projet.


### UI.01a — Police WOFF2 embarquée (premier lot)

Dans les éléments textuels de l'Inspector, le champ Font · WOFF2 importe une police
locale (512 Kio maximum). Le fichier est validé par le navigateur avant l'écriture
de `uiElement.fontData` et de son nom dans les données du composant. Aucun CDN ni URL
de police distante n'est utilisé. Retirer la police restaure le rendu historique.
Les vues DOM et Canvas partagent le chargement FontFace ; la rasterisation est
invalidée après le chargement asynchrone. Limite actuelle : 64 faces distinctes
par document, police incorporée par composant, pas encore de registre d'assets
partagés ni de sélection depuis Project/Library. Les polices des contrôles natifs
DOM, les variantes de graisse dédiées et le cycle de vie lors du changement de
projet restent à traiter. Les tests de navigateur, sauvegarde et export hors ligne
doivent encore confirmer l'intégration réelle. Aucun fichier de police fourni.
