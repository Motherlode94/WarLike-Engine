// RTSVehicleProduction — production multi-types des véhicules et
// aéronefs du roster RTSVehicleType (20 types, #975), par bâtiment :
// usine (factory), héliport (heliport), aérodrome (airfield).
//
// Intégration tranche B : RTSBuildingProduction (#959) ne produit
// qu'un seul modèle par bâtiment ; ce script-ci produit n'importe
// quel type du roster dont le template est présent
// dans la scène. Tout ce qui est statique reste éditable avant
// Play : le bâtiment, les templates (modèles catalogue désactivés,
// tag templateTag, RTSVehicleType avec le typeId voulu, plus
// RTSAircraftController pour les aéronefs), le point d'apparition
// et le point de ralliement vivent dans la scène. Aucun modèle
// n'est créé de toutes pièces, aucun prototype : sans template en
// scène, la production du type est refusée explicitement.
//
// Coûts/temps : par défaut (usePresetCosts) lus depuis le preset
// du roster via ApplyPreset(typeId) — une seule source de vérité,
// RTSVehicleType. Mettre usePresetCosts à false pour utiliser les
// champs du template tels que réglés dans l'Inspector.
// Économie : RTSGameManager partagé, ou budget propre
// (useOwnBudget) pour l'IA ennemie, mêmes règles des deux côtés.
// Paiement à la mise en file, remboursement à l'annulation
// (intégral en file, au prorata pour l'unité en cours).
using UnityEngine;
using UnityEngine.AI;

public class RTSVehicleProduction : MonoBehaviour
{
    [Header("Bâtiment (Inspector)")]
    [Tooltip("factory, heliport ou airfield : seuls les types du roster produits ici sont acceptés.")]
    public string buildingType = "factory";
    [Tooltip("Faction des véhicules produits (0 joueur, 1 ennemi).")]
    public int factionId = 0;
    [Tooltip("Tag des modèles modèles désactivés placés en scène.")]
    public string templateTag = "VehicleTemplate";
    [Tooltip("Tag des véhicules vivants (plafond IA).")]
    public string vehicleTag = "Vehicle";

    [Header("Références (scène)")]
    public Transform spawnPoint;
    public Transform rallyPoint;
    public RTSGameManager gameManager;
    [Tooltip("Bâtiment hôte optionnel : hors service = production en pause.")]
    public RTSBuilding building;

    [Header("Production")]
    [Min(1)] public int maxQueue = 5;
    [Tooltip("Vrai : coûts/temps du preset roster. Faux : champs Inspector du template.")]
    public bool usePresetCosts = true;
    public float rallySpacing = 4f;
    public int rallyColumns = 3;

    [Header("Budget propre (IA ennemie)")]
    public bool useOwnBudget = false;
    [Min(0)] public int ownCredits = 2500;
    [Min(0)] public int ownSupplies = 500;
    [Min(0f)] public float budgetIncomePerSecond = 5f;

    [Header("Production automatique (IA)")]
    public bool autoProduce = false;
    public string autoTypeId = "light-tactical-vehicle";
    [Min(1f)] public float autoInterval = 25f;
    [Tooltip("Plafond de véhicules vivants de la faction (0 = aucun).")]
    public int autoMaxAlive = 0;

    [Header("Interface Canvas")]
    [Tooltip("Type produit par le bouton (signal produceSignal).")]
    public string selectedTypeId = "light-tactical-vehicle";
    public string produceSignal = "";
    public string cancelSignal = "";
    public string progressKey = "";
    public string queueKey = "";
    public string statusKey = "";

    [Header("État (lecture)")]
    public int queued = 0;
    public int produced = 0;
    public int cancelled = 0;
    public int rejected = 0;
    public float progress = 0f;
    public string currentTypeId = "";
    public string lastProducedTypeId = "";
    public string status = "Prêt";
    public string lastMessage = "";
    public string lastRejection = "";

    private string[] qType = new string[10];
    private int[] qCredits = new int[10];
    private int[] qAmmo = new int[10];
    private float[] qSeconds = new float[10];
    private float timer = 0f;
    private float autoTimer = 0f;
    private float incomeTimer = 0f;
    private GameObject pending;
    private string pendingTypeId = "";
    private float pendingDelay = 0f;
    private int pendingIndex = 0;

    void Start()
    {
        maxQueue = Mathf.Clamp(maxQueue, 1, 10);
        if (building == null)
            building = GetComponent<RTSBuilding>();
        if (produceSignal != "")
            Events.On(produceSignal, "OnProduceSignal");
        if (cancelSignal != "")
            Events.On(cancelSignal, "OnCancelSignal");
        RefreshStatus();
        Publish();
    }

    public void OnProduceSignal() { QueueVehicle(selectedTypeId); }
    public void OnCancelSignal() { CancelProduction(); }

    // Template du type en scène (modèle catalogue désactivé), ou
    // null. Aucun repli procédural : pas de template, pas de type.
    public GameObject FindTemplate(string typeId)
    {
        GameObject[] templates =
            GameObject.FindGameObjectsWithTag(templateTag);
        foreach (GameObject t in templates)
        {
            RTSVehicleType type = t.GetComponent<RTSVehicleType>();
            if (type != null && type.typeId == typeId)
                return t;
        }
        return null;
    }

    private bool Reject(string why)
    {
        rejected++;
        lastRejection = why;
        lastMessage = why;
        RefreshStatus();
        Publish();
        return false;
    }

    // Met un type du roster en file. Mêmes règles joueur et IA.
    public bool QueueVehicle(string typeId)
    {
        if (building != null && !building.IsWorking())
            return Reject("bâtiment hors service");
        if (queued >= maxQueue)
            return Reject("file pleine");
        GameObject template = FindTemplate(typeId);
        if (template == null)
            return Reject("modèle absent en scène : " + typeId);
        RTSVehicleType type = template.GetComponent<RTSVehicleType>();
        if (usePresetCosts && !type.ApplyPreset(typeId))
            return Reject("type inconnu du roster : " + typeId);
        if (type.buildingType != buildingType)
            return Reject(type.displayName + " se produit à : "
                + type.buildingType);
        if (!Pay(type.creditCost, type.ammoCost))
            return Reject("ressources insuffisantes pour "
                + type.displayName);
        qType[queued] = typeId;
        qCredits[queued] = type.creditCost;
        qAmmo[queued] = type.ammoCost;
        qSeconds[queued] = Mathf.Max(0.1f, type.buildSeconds);
        queued++;
        lastMessage = type.displayName + " en file (" + queued + ")";
        RefreshStatus();
        Publish();
        return true;
    }

    // Annule le dernier élément : intégral s'il attend, au prorata
    // du temps restant si c'est l'unité en cours.
    public bool CancelProduction()
    {
        if (queued <= 0) return false;
        int last = queued - 1;
        int refundCredits = qCredits[last];
        int refundAmmo = qAmmo[last];
        if (last == 0 && qSeconds[0] > 0f)
        {
            float remaining =
                Mathf.Clamp01(1f - timer / qSeconds[0]);
            refundCredits =
                Mathf.CeilToInt(qCredits[0] * remaining);
            refundAmmo = Mathf.CeilToInt(qAmmo[0] * remaining);
            timer = 0f;
            progress = 0f;
        }
        Refund(refundCredits, refundAmmo);
        lastMessage = "Annulé : " + qType[last];
        qType[last] = "";
        queued--;
        cancelled++;
        RefreshStatus();
        Publish();
        return true;
    }

    void Update()
    {
        SendPending();
        EarnIncome();
        AutoProduce();
        if (building != null && !building.IsWorking())
        {
            status = "Hors service";
            Publish();
            return;
        }
        if (queued <= 0)
        {
            timer = 0f;
            progress = 0f;
            RefreshStatus();
            Publish();
            return;
        }
        timer += Time.deltaTime;
        progress = Mathf.Clamp01(timer / qSeconds[0]);
        RefreshStatus();
        if (timer >= qSeconds[0])
        {
            timer = 0f;
            progress = 0f;
            CompleteCurrent();
        }
        Publish();
    }

    private void CompleteCurrent()
    {
        string typeId = qType[0];
        int headCredits = qCredits[0];
        int headAmmo = qAmmo[0];
        GameObject template = FindTemplate(typeId);
        // Retirer de la file dans tous les cas, puis produire ou
        // rembourser si le template a disparu entre-temps.
        for (int i = 1; i < queued; i++)
        {
            qType[i - 1] = qType[i];
            qCredits[i - 1] = qCredits[i];
            qAmmo[i - 1] = qAmmo[i];
            qSeconds[i - 1] = qSeconds[i];
        }
        queued--;
        if (template == null)
        {
            Refund(headCredits, headAmmo);
            lastMessage = "Modèle disparu, remboursé : " + typeId;
            RefreshStatus();
            return;
        }
        SpawnVehicle(template, typeId);
        RefreshStatus();
    }

    private void SpawnVehicle(GameObject template, string typeId)
    {
        Vector3 pos = spawnPoint != null
            ? spawnPoint.position : transform.position;
        Quaternion rot = spawnPoint != null
            ? spawnPoint.rotation : transform.rotation;
        GameObject clone = Instantiate(template, pos, rot);
        clone.SetActive(true);
        produced++;
        RTSVehicleType type = clone.GetComponent<RTSVehicleType>();
        string label = type != null ? type.displayName : typeId;
        clone.name = label + " " + produced;
        lastProducedTypeId = typeId;
        lastMessage = clone.name + " est prêt";
        pending = clone;
        pendingTypeId = typeId;
        pendingIndex = produced;
        pendingDelay = 0.3f;
        SendPendingNow();
    }

    // Les scripts du clone démarrent à l'image suivante : faction
    // et ralliement sont (ré)appliqués après un court délai.
    private void SendPending()
    {
        if (pending == null) return;
        pendingDelay -= Time.deltaTime;
        if (pendingDelay > 0f) return;
        SendPendingNow();
        pending = null;
    }

    private void SendPendingNow()
    {
        if (pending == null) return;
        RTSUnitIdentity identity =
            pending.GetComponent<RTSUnitIdentity>();
        if (identity != null)
        {
            identity.SetFaction(factionId);
            identity.unitName = pending.name;
        }
        RTSVehicleType type =
            pending.GetComponent<RTSVehicleType>();
        if (type != null)
        {
            type.factionId = factionId;
            if (usePresetCosts) type.ApplyPreset(pendingTypeId);
        }
        if (rallyPoint == null) return;
        int columns = Mathf.Max(1, rallyColumns);
        int place = (pendingIndex - 1) % (columns * 3);
        int row = Mathf.FloorToInt(place / (float)columns);
        int column = place % columns;
        Vector3 offset = new Vector3(
            (column - (columns - 1) * 0.5f) * rallySpacing,
            0f, row * rallySpacing);
        Vector3 destination = rallyPoint.position + offset;
        RTSAircraftController aircraft =
            pending.GetComponent<RTSAircraftController>();
        if (aircraft != null)
        {
            aircraft.factionId = factionId;
            aircraft.OrderMove(destination);
            return;
        }
        RTSUnitOrders orders =
            pending.GetComponent<RTSUnitOrders>();
        if (orders != null)
            orders.ForceMoveTo(destination);
        else
        {
            NavMeshAgent agent =
                pending.GetComponent<NavMeshAgent>();
            if (agent != null)
                agent.SetDestination(destination);
        }
    }

    private bool Pay(int credits, int supplies)
    {
        if (useOwnBudget)
        {
            if (ownCredits < credits || ownSupplies < supplies)
                return false;
            ownCredits -= credits;
            ownSupplies -= supplies;
            return true;
        }
        if (gameManager == null) return false;
        if (gameManager.supplies < supplies) return false;
        if (!gameManager.SpendCredits(credits)) return false;
        gameManager.supplies -= supplies;
        return true;
    }

    private void Refund(int credits, int supplies)
    {
        if (useOwnBudget)
        {
            ownCredits += credits;
            ownSupplies += supplies;
            return;
        }
        if (gameManager == null) return;
        gameManager.AddCredits(credits);
        gameManager.supplies += supplies;
    }

    private void EarnIncome()
    {
        if (!useOwnBudget || budgetIncomePerSecond <= 0f) return;
        incomeTimer += Time.deltaTime;
        if (incomeTimer < 1f) return;
        incomeTimer -= 1f;
        ownCredits += Mathf.RoundToInt(budgetIncomePerSecond);
    }

    private void AutoProduce()
    {
        if (!autoProduce) return;
        autoTimer += Time.deltaTime;
        if (autoTimer < autoInterval) return;
        autoTimer = 0f;
        if (autoMaxAlive > 0
            && CountAlive() + queued >= autoMaxAlive) return;
        QueueVehicle(autoTypeId);
    }

    private int CountAlive()
    {
        int count = 0;
        GameObject[] vehicles =
            GameObject.FindGameObjectsWithTag(vehicleTag);
        foreach (GameObject v in vehicles)
        {
            RTSUnitIdentity identity =
                v.GetComponent<RTSUnitIdentity>();
            if (identity != null
                && identity.factionId == factionId
                && identity.alive)
                count++;
        }
        return count;
    }

    private void RefreshStatus()
    {
        currentTypeId = queued > 0 ? qType[0] : "";
        if (queued > 0)
            status = "Production " + currentTypeId
                + " — file : " + queued;
        else
            status = "Prêt — produits : " + produced;
    }

    private void Publish()
    {
        if (building != null)
        {
            building.status = status;
            building.progress = progress;
            building.actionLabel = "Produire " + selectedTypeId;
        }
        if (progressKey != "") Set(progressKey, progress);
        if (queueKey != "") Set(queueKey, queued);
        if (statusKey != "") Set(statusKey, status);
    }
}
