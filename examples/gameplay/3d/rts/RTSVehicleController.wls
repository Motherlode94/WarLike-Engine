// RTSVehicleController — véhicule terrestre pilotable en RTS.
//
// Script de jeu réutilisable (aucune valeur de scène dans le code) :
// à attacher à un véhicule déjà présent dans la scène, à côté de
// RTSUnitIdentity / RTSUnitOrders / RTSUnitHealth (sélection, ordres
// de groupe et HUD existants fonctionnent alors tels quels) et d'un
// NavMeshAgent (composant natif : contournement des colliders,
// terrain Gaia, gués peu profonds en mode "land", refus de l'eau
// profonde et des pentes trop fortes). Le tir, quand il est voulu,
// reste RTSUnitCombat sur le même objet ; ce contrôleur ne fait que
// relayer l'animation de tir. Aucun décor ni HUD n'est créé ici.
//
// Embarquement : les passagers sont masqués (intérieur non modélisé,
// comme RTSTransportSeat) et réapparaissent au point de sortie —
// c'est le seul repositionnement, explicite et documenté : jamais
// pendant le trajet, uniquement à l'embarquement/débarquement.
// Véhicule sélectionné : touche B = embarquer les fantassins alliés
// proches, touche V = débarquer tout le monde.
using UnityEngine;
using UnityEngine.AI;

public class RTSVehicleController : MonoBehaviour
{
    [Header("Transport")]
    [Min(0)] public int capacity = 6;
    [Min(0.5f)] public float embarkRadius = 9f;
    [Min(0.5f)] public float disembarkSpacing = 1.6f;
    [Min(0f)] public float disembarkClearance = 2f;
    [Min(1f)] public float vehicleLength = 6f;
    public string passengerTag = "RTSUnit";
    public string vehicleTag = "Vehicle";
    public GameObject exitPoint;
    public bool boardKeys = true;

    [Header("Movement (Inspector, appliqué au NavMeshAgent)")]
    [Min(0f)] public float moveSpeed = 8f;
    [Min(0.1f)] public float acceleration = 3f;
    [Min(1f)] public float angularSpeed = 70f;
    [Min(0f)] public float stoppingDistance = 1.2f;

    [Header("Animator")]
    public string speedParameter = "speed";
    public string reverseParameter = "reverse";
    public string fireParameter = "fire";

    [Header("Status")]
    public int passengerCount = 0;
    public int embarkedTotal = 0;
    public int disembarkedTotal = 0;
    public float currentSpeed = 0f;
    public bool driving = false;

    private GameObject[] passengers = new GameObject[32];
    private NavMeshAgent agent;
    private Animator animator;
    private RTSUnitIdentity identity;
    private RTSUnitOrders orders;
    private RTSUnitHealth health;
    private RTSUnitCombat combat;
    private int lastShotsFired = 0;
    private float idleTimer = 0f;

    void Start()
    {
        agent = GetComponent<NavMeshAgent>();
        animator = GetComponent<Animator>();
        identity = GetComponent<RTSUnitIdentity>();
        orders = GetComponent<RTSUnitOrders>();
        health = GetComponent<RTSUnitHealth>();
        combat = GetComponent<RTSUnitCombat>();
        ApplyMovementSettings();
    }

    public void ApplyMovementSettings()
    {
        if (agent == null)
            agent = GetComponent<NavMeshAgent>();
        if (agent == null)
            return;
        agent.speed = moveSpeed;
        agent.acceleration = acceleration;
        agent.angularSpeed = angularSpeed;
        agent.stoppingDistance = stoppingDistance;
        agent.updateRotation = true;
    }

    void Update()
    {
        ApplyMovementSettings();
        if (agent != null)
        {
            currentSpeed = agent.velocity.magnitude;
            driving = currentSpeed > 0.2f;
        }
        if (animator != null)
        {
            animator.SetFloat(speedParameter, currentSpeed);
            animator.SetBool(reverseParameter, false);
            if (combat != null && combat.shotsFired != lastShotsFired)
            {
                lastShotsFired = combat.shotsFired;
                animator.SetTrigger(fireParameter);
            }
        }
        // Arrivée : le pivot d'un véhicule est au-dessus du sol, donc
        // le test de distance de RTSUnitOrders peut ne jamais clore
        // l'ordre. Agent arrêté sans chemin = ordre terminé.
        if (orders != null && orders.moving && agent != null
            && !agent.hasPath && currentSpeed < 0.05f)
        {
            idleTimer += Time.deltaTime;
            if (idleTimer > 0.5f)
            {
                orders.StopOrder();
                idleTimer = 0f;
            }
        }
        else
            idleTimer = 0f;
        // Véhicule détruit : les passagers survivants débarquent au
        // point de sortie au lieu de disparaître avec la coque.
        if (health != null && !health.IsAlive() && passengerCount > 0)
            DisembarkAll();
        if (!boardKeys || orders == null || !orders.selected)
            return;
        if (Input.GetKeyDown(KeyCode.B))
            BoardNearby();
        else if (Input.GetKeyDown(KeyCode.V))
            DisembarkAll();
    }

    public bool CanBoard(GameObject unit)
    {
        if (unit == null || unit == gameObject)
            return false;
        if (passengerCount >= capacity || passengerCount >= 32)
            return false;
        if (!unit.activeInHierarchy)
            return false;
        if (unit.tag == vehicleTag)
            return false;
        RTSUnitIdentity other = unit.GetComponent<RTSUnitIdentity>();
        if (other == null || identity == null)
            return false;
        if (other.factionId != identity.factionId || !other.alive)
            return false;
        RTSUnitHealth otherHealth = unit.GetComponent<RTSUnitHealth>();
        if (otherHealth != null && !otherHealth.IsAlive())
            return false;
        float distance = Vector3.Distance(
            transform.position, unit.transform.position);
        return distance <= embarkRadius;
    }

    public bool Board(GameObject unit)
    {
        if (!CanBoard(unit))
            return false;
        RTSUnitOrders unitOrders = unit.GetComponent<RTSUnitOrders>();
        if (unitOrders != null)
        {
            unitOrders.StopOrder();
            unitOrders.SetSelected(false);
        }
        passengers[passengerCount] = unit;
        passengerCount++;
        embarkedTotal++;
        unit.SetActive(false);
        return true;
    }

    // Embarque les fantassins alliés dans le rayon, jusqu'à capacité.
    public int BoardNearby()
    {
        int boarded = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(passengerTag);
        foreach (GameObject unit in units)
        {
            if (Board(unit))
                boarded++;
        }
        return boarded;
    }

    public Vector3 ExitPosition(int index)
    {
        Vector3 basePoint;
        if (exitPoint != null)
            basePoint = exitPoint.transform.position;
        else
            basePoint = transform.position
                - transform.forward * (vehicleLength * 0.5f + disembarkClearance);
        float lateral = (index - (passengerCount - 1) * 0.5f) * disembarkSpacing;
        return basePoint + transform.right * lateral;
    }

    public int DisembarkAll()
    {
        int count = passengerCount;
        for (int i = 0; i < count; i++)
        {
            GameObject unit = passengers[i];
            passengers[i] = null;
            if (unit == null)
                continue;
            unit.transform.position = ExitPosition(i);
            unit.SetActive(true);
            RTSUnitOrders unitOrders = unit.GetComponent<RTSUnitOrders>();
            if (unitOrders != null)
                unitOrders.StopOrder();
            disembarkedTotal++;
        }
        passengerCount = 0;
        return count;
    }

    public bool HasPassenger(GameObject unit)
    {
        for (int i = 0; i < passengerCount; i++)
        {
            if (passengers[i] == unit)
                return true;
        }
        return false;
    }
}
