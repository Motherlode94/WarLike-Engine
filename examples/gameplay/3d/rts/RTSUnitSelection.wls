using UnityEngine;

// RTSUnitSelection.wls
// Clic gauche : selectionne l'unite sous la souris (Maj = ajouter ou retirer).
// Glisser : rectangle de selection, seules les unites dont le centre projete
// est dans le rectangle et qui peuvent recevoir des ordres sont selectionnees
// (Maj conserve en plus la selection precedente hors rectangle).
// Clic dans le vide : tout deselectionner. Echap pendant le glisser : annuler.
// Touches 1 a 6 : selectionne l'escouade Alpha, Bravo, Charlie, Delta, Echo ou Foxtrot.
// Le SelectionFrame vit dans le Canvas Overlay, inactif au repos ; ce script
// ne fait que l'activer pendant le glisser et regler son RectTransform.
// Remplace le clic de RTSUnitOrders : clickSelection est donc decoche sur les unites.
public class RTSUnitSelection : MonoBehaviour
{
    public string unitTag = "RTSUnit";
    public RTSSquadManager squadManager;
    public GameObject selectionFrame;
    public RectTransform frameRect;
    public float dragThreshold = 8f;
    public float minimumClickRadius = 22f;
    // Canvas Scaler du Canvas qui porte le SelectionFrame (Inspector) :
    // le cadre suit le redimensionnement de la Game View comme Unity.
    public float canvasReferenceWidth = 1920f;
    public float canvasReferenceHeight = 1080f;
    public float canvasMatchWidthOrHeight = 0.5f;

    private bool pressed = false;
    private bool dragging = false;
    private Vector3 start;
    private float startScreenWidth = 0f;
    private float startScreenHeight = 0f;

    void Start()
    {
        HideFrame();
    }

    void OnDisable()
    {
        pressed = false;
        dragging = false;
        HideFrame();
    }

    void Update()
    {
        CheckSquadKeys();
        if (Input.GetMouseButtonDown(0))
        {
            pressed = true;
            dragging = false;
            start = Input.mousePosition;
            startScreenWidth = Screen.width;
            startScreenHeight = Screen.height;
        }
        if (!pressed)
            return;
        if (Input.GetKeyDown(KeyCode.Escape))
        {
            pressed = false;
            dragging = false;
            HideFrame();
            return;
        }
        if (Screen.width != startScreenWidth || Screen.height != startScreenHeight)
        {
            // Les pixels du depart appartiennent a l'ancienne Game View :
            // annuler plutot que selectionner un rectangle fausse.
            pressed = false;
            dragging = false;
            HideFrame();
            return;
        }
        Vector3 now = Input.mousePosition;
        if (!dragging && Vector3.Distance(now, start) > dragThreshold)
        {
            dragging = true;
            if (selectionFrame != null)
                selectionFrame.SetActive(true);
        }
        if (dragging)
            DrawFrame(now);
        if (Input.GetMouseButton(0))
            return;
        pressed = false;
        HideFrame();
        bool add = Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift);
        if (dragging)
            SelectInFrame(now, add);
        else
            SelectAt(now, add);
        dragging = false;
    }

    private void HideFrame()
    {
        if (selectionFrame != null)
            selectionFrame.SetActive(false);
    }

    private void CheckSquadKeys()
    {
        if (squadManager == null)
            return;
        if (Input.GetKeyDown(KeyCode.Alpha1)) squadManager.SelectSquad(1);
        else if (Input.GetKeyDown(KeyCode.Alpha2)) squadManager.SelectSquad(2);
        else if (Input.GetKeyDown(KeyCode.Alpha3)) squadManager.SelectSquad(3);
        else if (Input.GetKeyDown(KeyCode.Alpha4)) squadManager.SelectSquad(4);
        else if (Input.GetKeyDown(KeyCode.Alpha5)) squadManager.SelectSquad(5);
        else if (Input.GetKeyDown(KeyCode.Alpha6)) squadManager.SelectSquad(6);
    }

    private float CanvasScale()
    {
        float width = Mathf.Max(1f, Screen.width);
        float height = Mathf.Max(1f, Screen.height);
        float referenceWidth = Mathf.Max(1f, canvasReferenceWidth);
        float referenceHeight = Mathf.Max(1f, canvasReferenceHeight);
        float match = Mathf.Clamp01(canvasMatchWidthOrHeight);
        // Meme interpolation logarithmique que le Canvas Scaler Unity
        // (Scale With Screen Size) et que uiCanvasScale cote moteur.
        return Mathf.Pow(2f,
            (1f - match) * Mathf.Log(width / referenceWidth, 2f)
            + match * Mathf.Log(height / referenceHeight, 2f));
    }

    private void DrawFrame(Vector3 now)
    {
        if (frameRect == null)
            return;
        float scale = CanvasScale();
        frameRect.anchoredPosition = new Vector2(Mathf.Min(start.x, now.x) / scale, Mathf.Min(start.y, now.y) / scale);
        frameRect.sizeDelta = new Vector2(Mathf.Abs(now.x - start.x) / scale, Mathf.Abs(now.y - start.y) / scale);
    }

    private void SelectAt(Vector3 point, bool add)
    {
        Camera view = Camera.main;
        if (view == null)
            return;
        GameObject best = null;
        float bestScore = 1f;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null)
                continue;
            if (!add && orders.selected)
                orders.SetSelected(false);
            Vector3 center = view.WorldToScreenPoint(unit.transform.position);
            if (center.z <= 0f)
                continue;
            float size = unit.GetComponent<RTSVehicleController>() != null ? 3f : 0.9f;
            Vector3 edge = view.WorldToScreenPoint(unit.transform.position + view.transform.right * size);
            float radius = Mathf.Max(minimumClickRadius, Mathf.Abs(edge.x - center.x));
            float dx = center.x - point.x;
            float dy = center.y - point.y;
            float score = Mathf.Sqrt(dx * dx + dy * dy) / radius;
            if (score < bestScore && orders.CanReceiveOrders())
            {
                bestScore = score;
                best = unit;
            }
        }
        if (best == null)
            return;
        RTSUnitOrders target = best.GetComponent<RTSUnitOrders>();
        target.SetSelected(add ? !target.selected : true);
    }

    private void SelectInFrame(Vector3 now, bool add)
    {
        Camera view = Camera.main;
        if (view == null)
            return;
        float left = Mathf.Min(start.x, now.x);
        float right = Mathf.Max(start.x, now.x);
        float bottom = Mathf.Min(start.y, now.y);
        float top = Mathf.Max(start.y, now.y);
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null)
                continue;
            Vector3 p = view.WorldToScreenPoint(unit.transform.position);
            bool inside = p.z > 0f && p.x >= left && p.x <= right && p.y >= bottom && p.y <= top;
            if (inside && orders.CanReceiveOrders())
                orders.SetSelected(true);
            else if (!add && orders.selected)
                orders.SetSelected(false);
        }
    }
}
