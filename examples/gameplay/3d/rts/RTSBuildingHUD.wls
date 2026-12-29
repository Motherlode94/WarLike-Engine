using UnityEngine;
using UnityEngine.UI;

// RTSBuildingHUD — panneau contextuel bâtiment du HUD allégé
// (LE JEU D'ABORD, LE HUD ENSUITE). Rien de sélectionné : aucun
// panneau. Bâtiment joueur sélectionné : fiche compacte, catalogue
// compact des escouades complètes / véhicules / aériens selon le
// type de bâtiment, et file de production séparée (progression
// réelle lue sur RTSBuildingProduction, annulation remboursée,
// ralliement repositionnable au clic). Les éléments statiques
// vivent dans la scène, éditables avant Play ; ce script ne fait
// qu'actualiser visibilité et données.
public class RTSBuildingHUD : MonoBehaviour
{
    [Header("References")]
    public RTSHudDisplay display;
    public RTSSquadManager squadManager;
    public GameObject unitPanel;
    public GameObject buildingPanel;

    [Header("Fiche")]
    public Text titleText;
    public Text statusText;
    public Text healthText;
    public Image healthBar;
    public Image progressBar;
    public Text actionText;

    [Header("Catalogue contextuel (scène)")]
    [Tooltip("Panneau catalogue, visible seulement bâtiment joueur sélectionné.")]
    public GameObject cataloguePanel;
    [Tooltip("Conteneur des boutons escouades (Caserne).")]
    public GameObject catalogueInfantry;
    [Tooltip("Conteneur des boutons véhicules (Usine).")]
    public GameObject catalogueVehicle;
    [Tooltip("Conteneur des boutons aériens (Héliport).")]
    public GameObject catalogueAir;
    [Tooltip("Titre du catalogue (nom du bâtiment).")]
    public Text catalogueTitle;

    [Header("File de production séparée (scène)")]
    public GameObject queuePanel;
    public Text queueLabel;
    public Image queueProgress;
    [Tooltip("Tag des lignes RTSBuildingProduction cherchées pour la file.")]
    public string productionTag = "BuildingProduction";

    [Header("Batiments")]
    public GameObject building1;
    public GameObject building2;
    public GameObject building3;
    public GameObject building4;
    public GameObject building5;

    [Header("Etat")]
    public GameObject current;
    public int queuedTotal = 0;
    public bool rallyArmed = false;

    private Vector3 pressPoint;
    private float timer = 1f;

    void Start()
    {
        Show(null);
    }

    void Update()
    {
        if (Input.GetMouseButtonDown(0))
            pressPoint = Input.mousePosition;
        if (Input.GetMouseButtonUp(0) && Vector3.Distance(pressPoint, Input.mousePosition) < 8f)
            Pick();

        timer += Time.deltaTime;
        if (timer < 0.2f)
            return;
        timer = 0f;

        // Une unite selectionnee reprend la place du panneau.
        if (current != null && squadManager != null && display != null && display.commandHUD != null && display.commandHUD.selectedUnits > 0)
        {
            squadManager.RefreshStatistics();
            if (squadManager.selectedUnits > 0)
                Show(null);
        }
        Refresh();
    }

    private void Pick()
    {
        Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
        if (!Physics.Raycast(ray, out RaycastHit hit, 1000f))
        {
            if (!rallyArmed)
                Show(null);
            return;
        }
        if (rallyArmed && current != null)
        {
            SetRally(hit.point);
            return;
        }
        RTSBuilding found = hit.collider.gameObject.GetComponent<RTSBuilding>();
        Show(found == null ? null : hit.collider.gameObject);
    }

    public void Show(GameObject target)
    {
        if (current != null)
            current.GetComponent<RTSBuilding>().SetSelected(false);
        current = target;
        rallyArmed = false;
        bool playerBuilding = target != null
            && target.GetComponent<RTSBuilding>().factionId == 0;
        if (buildingPanel != null)
            buildingPanel.SetActive(target != null);
        if (cataloguePanel != null)
            cataloguePanel.SetActive(playerBuilding);
        if (queuePanel != null)
            queuePanel.SetActive(playerBuilding);
        if (target == null)
            return;
        if (squadManager != null)
            squadManager.DeselectAll();
        target.GetComponent<RTSBuilding>().SetSelected(true);
        RefreshCatalogue();
        timer = 1f;
    }

    // Catalogue filtré par type de bâtiment : escouades complètes à
    // la caserne, véhicules à l'usine, aériens à l'héliport.
    private void RefreshCatalogue()
    {
        if (current == null)
            return;
        string type = "";
        RTSBuildingProduction[] lines = ProductionLines();
        foreach (RTSBuildingProduction line in lines)
            type = line.buildingType;
        if (catalogueInfantry != null)
            catalogueInfantry.SetActive(type == "Caserne" || type == "");
        if (catalogueVehicle != null)
            catalogueVehicle.SetActive(type == "Usine");
        if (catalogueAir != null)
            catalogueAir.SetActive(type == "Héliport");
        if (catalogueTitle != null)
            catalogueTitle.text = current.GetComponent<RTSBuilding>().buildingName;
    }

    // Lignes de production rattachées au bâtiment sélectionné.
    private RTSBuildingProduction[] ProductionLines()
    {
        RTSBuildingProduction[] found = new RTSBuildingProduction[16];
        int count = 0;
        if (current == null)
            return new RTSBuildingProduction[0];
        GameObject[] tagged = GameObject.FindGameObjectsWithTag(productionTag);
        foreach (GameObject host in tagged)
        {
            RTSBuildingProduction line = host.GetComponent<RTSBuildingProduction>();
            if (line == null)
                continue;
            bool attached = host == current
                || (line.building != null && line.building.gameObject == current);
            if (attached && count < found.Length)
            {
                found[count] = line;
                count++;
            }
        }
        RTSBuildingProduction[] lines = new RTSBuildingProduction[count];
        for (int i = 0; i < count; i++)
            lines[i] = found[i];
        return lines;
    }

    private void Refresh()
    {
        if (current == null)
            return;
        RTSBuilding building = current.GetComponent<RTSBuilding>();
        titleText.text = building.buildingName;
        statusText.text = building.repairing ? "Reparation en cours - " + building.status : building.status;
        healthBar.fillAmount = building.GetHealthRatio();
        healthText.text = Mathf.RoundToInt(building.currentHealth) + " / " + Mathf.RoundToInt(building.maxHealth);
        progressBar.fillAmount = building.progress;
        actionText.text = building.actionLabel;
        RefreshQueue();
    }

    // File séparée : total en file, progression réelle de la ligne
    // en cours, statut. Aucune valeur inventée.
    private void RefreshQueue()
    {
        queuedTotal = 0;
        float best = 0f;
        string label = "File vide";
        foreach (RTSBuildingProduction line in ProductionLines())
        {
            queuedTotal += line.queued;
            if (line.queued > 0 && line.progress >= best)
            {
                best = line.progress;
                label = line.unitLabel + " — file " + line.queued
                    + " · " + Mathf.RoundToInt(line.progress * 100f) + " %";
            }
        }
        if (queueLabel != null)
            queueLabel.text = rallyArmed
                ? "Clique le sol : nouveau ralliement" : label;
        if (queueProgress != null)
            queueProgress.fillAmount = best;
    }

    // BOUTONS FILE

    public void CancelQueue()
    {
        foreach (RTSBuildingProduction line in ProductionLines())
        {
            if (line.queued > 0 && line.CancelProduction())
            {
                if (display != null)
                    display.Say(line.lastMessage);
                timer = 1f;
                return;
            }
        }
        if (display != null)
            display.Say("File vide, rien à annuler");
    }

    public void ArmRally()
    {
        rallyArmed = current != null;
        timer = 1f;
    }

    private void SetRally(Vector3 point)
    {
        foreach (RTSBuildingProduction line in ProductionLines())
        {
            if (line.rallyPoint != null)
                line.rallyPoint.position = point;
        }
        rallyArmed = false;
        if (display != null)
            display.Say("Ralliement déplacé");
        timer = 1f;
    }

    // BOUTONS FICHE

    public void Action()
    {
        if (current == null)
            return;
        CommandTower tower = current.GetComponent<CommandTower>();
        RTSResourceBuilding producer = current.GetComponent<RTSResourceBuilding>();
        RTSFieldCamp camp = current.GetComponent<RTSFieldCamp>();
        RTSHelipad helipad = current.GetComponent<RTSHelipad>();

        if (tower != null)
        {
            tower.TrainInfantry();
            display.Say(tower.lastMessage);
        }
        else if (producer != null)
            display.Say(producer.Boost() ? "Production doublee pendant 30 s" : "Impossible : deja actif ou credits insuffisants");
        else if (camp != null)
            display.Say(camp.HealArmy() ? "Toute l'armee est soignee" : "Munitions insuffisantes");
        else if (helipad != null)
            display.Say(helipad.CallSupplies() ? "Ravitaillement en route" : "Impossible : piste occupee ou carburant insuffisant");
        timer = 1f;
    }

    public void Repair()
    {
        if (current == null)
            return;
        RTSBuilding building = current.GetComponent<RTSBuilding>();
        display.Say(building.StartRepair() ? "Reparation lancee" : building.destroyed ? "Batiment detruit" : "Aucun degat a reparer");
        timer = 1f;
    }

    public void Focus()
    {
        if (current != null)
            LookAt(current.transform.position);
    }

    public void Close()
    {
        Show(null);
    }

    public void OpenBuilding(int index)
    {
        GameObject target = building1;
        if (index == 2) target = building2;
        else if (index == 3) target = building3;
        else if (index == 4) target = building4;
        else if (index == 5) target = building5;
        squadManager.DeselectAll();
        Show(target);
        LookAt(target.transform.position);
    }

    // Deplace la camera sans changer son angle ni son zoom.
    private void LookAt(Vector3 point)
    {
        if (Camera.main == null)
            return;
        Transform view = Camera.main.transform;
        Vector3 direction = view.forward;
        if (direction.y > -0.05f)
            return;
        float distance = view.position.y / -direction.y;
        Vector3 center = view.position + direction * distance;
        view.position = new Vector3(view.position.x + point.x - center.x, view.position.y, view.position.z + point.z - center.z);
    }
}
