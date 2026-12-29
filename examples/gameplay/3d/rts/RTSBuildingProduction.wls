// RTSBuildingProduction — production d'unités par un bâtiment RTS.
//
// Script de jeu réutilisable : le même composant sert une Caserne
// (recrutement d'infanterie), une Usine (production de véhicules) et un
// Héliport (production d'hélicoptères) ; seuls le modèle d'unité, les
// coûts, le temps et les points d'apparition/ralliement changent, tous
// réglables dans l'Inspector. Aucune valeur de scène n'est codée en dur.
//
// Le bâtiment, le modèle d'unité (désactivé, comme un prefab), le point
// d'apparition et le point de ralliement vivent dans la scène, visibles
// et modifiables avant Play ; ce script ne fait que piloter le
// comportement : file d'attente, progression, coûts, annulation avec
// remboursement, apparition et ordre de ralliement.
//
// Économie : par défaut les crédits/munitions de RTSGameManager
// (SpendCredits) ; avec useOwnBudget, le bâtiment tient son propre
// budget (production IA ennemie sans puiser dans les crédits du joueur),
// rechargé par budgetIncomePerSecond. Annulation : le dernier élément
// de la file est remboursé intégralement ; l'unité en cours est
// remboursée au prorata du temps restant (arrondi supérieur).
//
// Interface : les boutons Canvas émettent produceSignal / cancelSignal
// (eventName), écoutés ici ; l'état est publié dans les variables
// globales progressKey / queueKey / statusKey pour l'affichage HUD, et
// synchronisé sur RTSBuilding (status/progress/actionLabel) si présent.
//
// Limite honnête : l'unité produite est déplaçable et ordonnable
// (NavMeshAgent + RTSUnitOrders) et, si son modèle porte RTSUnitCombat,
// elle tire à vue. Le pilotage direct des véhicules/hélicoptères
// dépend du lot véhicules de CENDRE_02, pas de ce script.
using UnityEngine;
using UnityEngine.AI;

public class RTSBuildingProduction : MonoBehaviour
{
    [Header("Type de bâtiment")]
    [Tooltip("Libellé libre : Caserne, Usine, Héliport…")]
    public string buildingType = "Caserne";
    [Tooltip("Faction des unités produites (0 joueur, 1 ennemi).")]
    public int factionId = 0;
    [Tooltip("Libellé des unités produites, numérotées à la sortie.")]
    public string unitLabel = "Recrue";

    [Header("Références (scène)")]
    [Tooltip("Modèle d'unité désactivé dans la scène, copié à chaque production.")]
    public GameObject unitModel;
    [Tooltip("Point d'apparition (sortie du bâtiment).")]
    public Transform spawnPoint;
    [Tooltip("Point de ralliement : l'unité produite s'y rend.")]
    public Transform rallyPoint;
    [Tooltip("Économie partagée (crédits/munitions), si pas de budget propre.")]
    public RTSGameManager gameManager;
    [Tooltip("Bâtiment hôte pour status/progress (optionnel).")]
    public RTSBuilding building;

    [Header("Production (Inspector)")]
    [Min(0)] public int creditCost = 100;
    [Min(0)] public int supplyCost = 10;
    [Min(0.1f)] public float productionTime = 5f;
    [Min(1)] public int maxQueue = 5;
    [Tooltip("Espacement des places de ralliement (m).")]
    public float rallySpacing = 2f;
    [Tooltip("Places de ralliement par rangée.")]
    public int rallyColumns = 4;

    [Header("Budget propre (IA ennemie)")]
    public bool useOwnBudget = false;
    [Min(0)] public int ownCredits = 500;
    [Min(0)] public int ownSupplies = 100;
    [Min(0f)] public float budgetIncomePerSecond = 2f;

    [Header("Production automatique (IA)")]
    public bool autoProduce = false;
    [Tooltip("Délai entre deux demandes automatiques (s).")]
    public float autoInterval = 20f;
    [Tooltip("Plafond d'unités vivantes de la faction pour l'IA (0 = aucun).")]
    public int autoMaxAlive = 0;
    public string unitTag = "RTSUnit";

    [Header("Interface Canvas")]
    [Tooltip("Signal du bouton Produire (eventName), vide = aucun.")]
    public string produceSignal = "";
    [Tooltip("Signal du bouton Annuler (eventName), vide = aucun.")]
    public string cancelSignal = "";
    [Tooltip("Variable globale de progression 0..1 pour le HUD.")]
    public string progressKey = "";
    [Tooltip("Variable globale de taille de file pour le HUD.")]
    public string queueKey = "";
    [Tooltip("Variable globale de statut pour le HUD.")]
    public string statusKey = "";

    [Header("État (lecture)")]
    public int queued = 0;
    public int produced = 0;
    public int cancelled = 0;
    public float progress = 0f;
    public string status = "Prêt";
    public string lastMessage = "";

    private float timer = 0f;
    private float autoTimer = 0f;
    private float incomeTimer = 0f;
    private GameObject pending;
    private float pendingDelay = 0f;
    private int pendingIndex = 0;

    void Start()
    {
        if (building == null)
            building = GetComponent<RTSBuilding>();
        if (produceSignal != "")
            Events.On(produceSignal, "OnProduceSignal");
        if (cancelSignal != "")
            Events.On(cancelSignal, "OnCancelSignal");
        Publish();
    }

    void Update()
    {
        SendPending();
        EarnIncome();
        AutoProduce();
        if (building != null && !building.IsWorking())
        {
            status = "Hors service";
            progress = 0f;
            Publish();
            return;
        }
        if (queued <= 0)
        {
            timer = 0f;
            progress = 0f;
            status = "Prêt — produits : " + produced;
            Publish();
            return;
        }
        timer += Time.deltaTime;
        progress = Mathf.Clamp01(timer / productionTime);
        status = "Production " + unitLabel + " — file : " + queued;
        if (timer >= productionTime)
        {
            timer = 0f;
            queued--;
            SpawnUnit();
        }
        Publish();
    }

    public void OnProduceSignal()
    {
        QueueProduction();
    }

    public void OnCancelSignal()
    {
        CancelProduction();
    }

    // Met une unité en file si le bâtiment fonctionne, la file n'est pas
    // pleine et le coût est payé. Retourne vrai si la demande est acceptée.
    public bool QueueProduction()
    {
        if (unitModel == null || spawnPoint == null)
        {
            lastMessage = buildingType + " : modèle ou point d'apparition manquant";
            return false;
        }
        if (building != null && !building.IsWorking())
        {
            lastMessage = buildingType + " hors service";
            return false;
        }
        if (queued >= maxQueue)
        {
            lastMessage = buildingType + " : file pleine (" + maxQueue + ")";
            return false;
        }
        if (!Pay(creditCost, supplyCost))
        {
            lastMessage = "Ressources insuffisantes pour " + unitLabel;
            return false;
        }
        queued++;
        lastMessage = unitLabel + " en file (" + queued + ")";
        Publish();
        return true;
    }

    // Annule un élément de la file avec remboursement : intégral pour un
    // élément en attente, au prorata du temps restant pour l'unité en
    // cours de production.
    public bool CancelProduction()
    {
        if (queued <= 0)
        {
            lastMessage = buildingType + " : rien à annuler";
            return false;
        }
        int refundCredits = creditCost;
        int refundSupplies = supplyCost;
        if (queued == 1 && timer > 0f)
        {
            float remaining = 1f - Mathf.Clamp01(timer / productionTime);
            refundCredits = Mathf.CeilToInt(creditCost * remaining);
            refundSupplies = Mathf.CeilToInt(supplyCost * remaining);
            timer = 0f;
            progress = 0f;
        }
        queued--;
        cancelled++;
        Refund(refundCredits, refundSupplies);
        lastMessage = "Production annulée, remboursé " + refundCredits + " cr.";
        Publish();
        return true;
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
        if (gameManager == null)
            return false;
        if (gameManager.supplies < supplies)
            return false;
        if (!gameManager.SpendCredits(credits))
            return false;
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
        if (gameManager == null)
            return;
        gameManager.AddCredits(credits);
        gameManager.supplies += supplies;
    }

    private void EarnIncome()
    {
        if (!useOwnBudget || budgetIncomePerSecond <= 0f)
            return;
        incomeTimer += Time.deltaTime;
        if (incomeTimer < 1f)
            return;
        incomeTimer -= 1f;
        ownCredits += Mathf.RoundToInt(budgetIncomePerSecond);
    }

    private void AutoProduce()
    {
        if (!autoProduce)
            return;
        autoTimer += Time.deltaTime;
        if (autoTimer < autoInterval)
            return;
        autoTimer = 0f;
        if (autoMaxAlive > 0 && CountAlive() + queued >= autoMaxAlive)
            return;
        QueueProduction();
    }

    private int CountAlive()
    {
        int count = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitIdentity identity = unit.GetComponent<RTSUnitIdentity>();
            if (identity != null && identity.factionId == factionId && identity.alive)
                count++;
        }
        return count;
    }

    private void SpawnUnit()
    {
        GameObject clone = Instantiate(unitModel, spawnPoint.position, spawnPoint.rotation);
        clone.SetActive(true);
        produced++;
        clone.name = unitLabel + " " + produced;
        pending = clone;
        pendingIndex = produced;
        pendingDelay = 0.3f;
        lastMessage = clone.name + " est prêt";
        SendPendingNow();
    }

    // Les scripts de l'unité démarrent à l'image suivante : identité et
    // ordre de ralliement sont (ré)appliqués après un court délai.
    private void SendPending()
    {
        if (pending == null)
            return;
        pendingDelay -= Time.deltaTime;
        if (pendingDelay > 0f)
            return;
        SendPendingNow();
        pending = null;
    }

    private void SendPendingNow()
    {
        if (pending == null)
            return;
        RTSUnitIdentity identity = pending.GetComponent<RTSUnitIdentity>();
        if (identity != null)
        {
            identity.SetFaction(factionId);
            identity.unitName = pending.name;
        }
        if (rallyPoint == null)
            return;
        int columns = Mathf.Max(1, rallyColumns);
        int place = (pendingIndex - 1) % (columns * 3);
        int row = Mathf.FloorToInt(place / (float)columns);
        int column = place % columns;
        Vector3 offset = new Vector3((column - (columns - 1) * 0.5f) * rallySpacing, 0f, row * rallySpacing);
        Vector3 destination = rallyPoint.position + offset;
        RTSUnitOrders orders = pending.GetComponent<RTSUnitOrders>();
        if (orders != null)
            orders.ForceMoveTo(destination);
        else
        {
            NavMeshAgent agent = pending.GetComponent<NavMeshAgent>();
            if (agent != null)
                agent.SetDestination(destination);
        }
    }

    private void Publish()
    {
        if (building != null)
        {
            building.status = status;
            building.progress = progress;
            building.actionLabel = "Produire " + unitLabel + " (" + creditCost + " cr.)";
        }
        if (progressKey != "")
            Set(progressKey, progress);
        if (queueKey != "")
            Set(queueKey, queued);
        if (statusKey != "")
            Set(statusKey, status);
    }
}
