# Canvas et interface du jeu, comme dans Unity (2D et 3D)

## Créer une interface

**GameObject > UI > Button** (ou Text, Image, Slider…) fonctionne même sans Canvas : comme Unity, WarLike crée un **Canvas** et un **EventSystem**, puis place l’élément sous le Canvas. Un élément créé quand un objet UI est sélectionné devient son enfant.

## La voir et la modifier dans la vue Scène

- L’interface est affichée pendant l’édition, en 2D et en 3D (case **UI** de la barre d’outils de la scène pour la masquer). Elle est inerte : aucun clic, aucun signal hors Play.
- **Outil Rectangle (T)** : clic sur un élément UI pour le sélectionner, glisser pour le déplacer ; les 8 poignées le redimensionnent (le coin opposé reste en place, **Alt** redimensionne autour du centre). Le pivot (cercle bleu), les ancres (triangles) et le rectangle du parent sont dessinés. Chaque glissement est une étape d’annulation.
- Un enfant placé par un Layout Group n’a pas de poignées : ses valeurs sont pilotées par le groupe (l’Inspector le signale).

## Inspector · RectTransform

- **Anchor Presets** : le carré en haut à gauche ouvre la grille 4 × 4 (gauche / centre / droite / étiré × haut / milieu / bas / étiré). L’élément reste à sa place ; **Shift** (ou la case « Shift : pivot ») place aussi le pivot, **Alt** (ou « Alt : position ») place l’élément sur ses ancres — un axe étiré remplit alors son parent.
- **Pos X / Pos Y / Width / Height**, ou **Left / Right / Top / Bottom** sur un axe étiré, comme dans Unity.

## Canvas · Render Mode

| Mode | Rendu |
|---|---|
| Screen Space - Overlay | Par-dessus la vue, mis à l’échelle par le Canvas Scaler (mode des canvases existants). |
| Screen Space - Camera | Comme Overlay ; `Plane Distance` est conservé. La profondeur avec les objets 3D n’est pas gérée. |
| World Space | Un rectangle dans la scène : position et rotation du GameObject Canvas, taille = Size Delta de son RectTransform, `Échelle` mètres par pixel (0,01 par défaut). Projeté avec la caméra 2D ou 3D, cliquable en Play. Toujours dessiné devant les objets 3D. |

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
- Événements : `onClick`, `onValueChanged`, `onEndEdit` avec `AddListener(Methode)`, `AddListener(() => …)`, `AddListener(v => …)`, `RemoveListener`, `RemoveAllListeners`, `Invoke`. Changer `value` / `isOn` / `text` depuis un script déclenche `onValueChanged` ; `SetValueWithoutNotify` ne le déclenche pas. Les écouteurs s’exécutent au début de l’image suivante (EventSystem).
- **On Click ()** dans l’Inspector du Button : liste d’appels « objet + méthode publique d’un script (+ argument int, float, string ou bool) », exécutée à chaque clic en Play et dans le jeu exporté.
- Différence avec Unity : le texte d’un Button est porté par le Button lui-même ; `GetComponent<Text>()` et `GetComponentInChildren<Text>()` sur le bouton le renvoient.

## Compatibilité

Les canvases existants restent en Overlay et gardent leur rendu ; leurs données ne sont pas réécrites. La case **UI** de la vue Scène est une préférence d’affichage de l’éditeur (`warlike.sceneUi.v1`), jamais une donnée de projet.
