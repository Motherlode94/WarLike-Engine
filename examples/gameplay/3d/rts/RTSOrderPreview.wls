// RTSOrderPreview — visualiser où l'on dirige ses unités avant de confirmer.
//
// Script de jeu réutilisable (WL-ENGINE-001). À attacher au même manager que
// RTSGroupOrders, à la place de RTSPointerOrders (les deux donneraient
// l'ordre deux fois). Il branche le clic droit sur le système moteur
// FP.04 Destination Ghost Preview (docs/ghost-preview.md), qui dessine :
//   - un fantôme translucide à la position finale de chaque unité
//     (vert = place atteignable, rouge = refusée), orienté comme la
//     formation le sera à l'arrivée ;
//   - un anneau pointillé sous chaque fantôme ;
//   - une ligne pointillée de chaque unité vers sa destination, avec une
//     flèche dans le vrai sens de marche (convention +Z, PR #946).
// Rien n'est ordonné tant que le bouton est maintenu : relâcher confirme
// exactement le plan montré, Échap annule sans ordre. Glisser en maintenant
// oriente la formation (drag-to-orient) : la direction du glissement
// devient le facing d'arrivée.
//
// Les unités sélectionnées portent en plus un anneau de sélection au sol
// (Markers.Rings), qui les suit. Tous les réglages sont des champs publics
// modifiables dans l'Inspector ; aucune valeur n'est propre à une scène.
using UnityEngine;

public class RTSOrderPreview : MonoBehaviour
{
    [Header("Ordre")]
    [Tooltip("Tag des unités déplaçables.")]
    public string unitTag = "RTSUnit";
    [Tooltip("Bouton souris de l'ordre de déplacement (1 = clic droit).")]
    public int mouseButton = 1;
    [Tooltip("Layer du sol cliquable (colliders du terrain).")]
    public string groundLayer = "Ground";
    [Tooltip("Distance maximale du raycast souris (m).")]
    public float maxDistance = 1000f;

    [Header("Formation")]
    [Tooltip("Forme de la formation : grid, line, column ou wedge.")]
    public string formationShape = "grid";
    [Tooltip("Espacement entre unités dans la formation (m).")]
    [Min(0.1f)] public float formationSpacing = 2.5f;
    [Tooltip("Glissement minimal (m) pour orienter la formation.")]
    [Min(0f)] public float dragOrientThreshold = 1.5f;

    [Header("Visualisation")]
    [Tooltip("Anneau au sol sous chaque unité sélectionnée.")]
    public bool showSelectionRings = true;
    [Tooltip("Couleur des anneaux de sélection (#rrggbb).")]
    public string selectionRingColor = "#5ec8ff";
    [Tooltip("Intervalle (s) de rafraîchissement des anneaux.")]
    [Min(0.05f)] public float ringRefreshInterval = 0.25f;

    [Header("État (lecture)")]
    public bool previewing = false;
    public int previewReachable = 0;
    public Vector3 previewCenter;

    private bool dragging = false;
    private Vector3 pressPoint;
    private float ringTimer = 0f;

    void Update()
    {
        UpdateSelectionRings();

        if (Input.GetKeyDown(KeyCode.Escape) && dragging)
        {
            dragging = false;
            previewing = false;
            Navigation.CancelGroupDestination();
            return;
        }

        if (Input.GetMouseButtonDown(mouseButton))
        {
            if (GroundPoint())
            {
                Vector3 point = groundPoint;
                dragging = true;
                pressPoint = point;
                ShowPreview(point, Vector3.zero);
            }
            return;
        }

        if (!dragging)
            return;

        if (Input.GetMouseButton(mouseButton))
        {
            if (GroundPoint())
            {
                Vector3 point = groundPoint;
                Vector3 drag = point - pressPoint;
                drag.y = 0f;
                if (drag.magnitude >= dragOrientThreshold)
                    ShowPreview(pressPoint, drag.normalized);
                else
                    ShowPreview(point, Vector3.zero);
            }
            return;
        }

        if (Input.GetMouseButtonUp(mouseButton))
        {
            dragging = false;
            previewing = false;
            Navigation.ConfirmGroupDestination();
        }
    }

    private void ShowPreview(Vector3 center, Vector3 forward)
    {
        GameObject[] selected = SelectedUnits();
        if (selected.Length == 0)
        {
            previewing = false;
            previewReachable = 0;
            Navigation.CancelGroupDestination();
            return;
        }
        previewCenter = center;
        previewReachable = Navigation.PreviewGroupDestination(
            selected, center, formationShape, formationSpacing, forward);
        previewing = true;
    }

    private GameObject[] SelectedUnits()
    {
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        int count = 0;
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders != null && orders.selected)
                count++;
        }
        GameObject[] selected = new GameObject[count];
        int index = 0;
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders != null && orders.selected)
            {
                selected[index] = unit;
                index++;
            }
        }
        return selected;
    }

    private Vector3 groundPoint;

    private bool GroundPoint()
    {
        groundPoint = Vector3.zero;
        if (Camera.main == null)
            return false;
        int mask = LayerMask.GetMask(groundLayer);
        if (mask == 0)
            return false;
        Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
        RaycastHit hit;
        if (Physics.Raycast(ray, out hit, maxDistance, mask))
        {
            groundPoint = hit.point;
            return true;
        }
        return false;
    }

    private void UpdateSelectionRings()
    {
        if (!showSelectionRings)
            return;
        ringTimer -= Time.deltaTime;
        if (ringTimer > 0f)
            return;
        ringTimer = ringRefreshInterval;
        GameObject[] selected = SelectedUnits();
        if (selected.Length == 0)
            Markers.Clear();
        else
            Markers.Rings(selected, selectionRingColor);
    }
}
