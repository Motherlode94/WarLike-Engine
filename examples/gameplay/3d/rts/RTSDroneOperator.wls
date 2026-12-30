// RTSDroneOperator — soldat opérateur de drone.
//
// À attacher au soldat (spécialité « Opérateur drone », console /
// tablette de contrôle en équipement de scène) à côté de
// RTSUnitIdentity / RTSUnitOrders / NavMeshAgent. Le drone
// rattaché (champ drone, ou retrouvé par tag au démarrage) est
// dirigé depuis la sélection de l'opérateur :
//   X : bascule mode drone (les ordres de déplacement confirmés
//       partent au drone, l'opérateur reste en place) / mode soldat
//   F : décollage / atterrissage du drone
//   G : retour du drone vers l'opérateur
// Hors mode drone, l'opérateur se déplace et combat comme les
// autres soldats. Si l'opérateur tombe (santé sous le seuil ou
// NotifyOperatorDown), le drone applique son comportement
// Inspector (retour / pose / stationnaire). Deux factions,
// mêmes règles : l'IA utilise les mêmes méthodes publiques.
using UnityEngine;
using UnityEngine.AI;

public class RTSDroneOperator : MonoBehaviour
{
    [Header("Drone")]
    public GameObject drone;
    public string droneTag = "Drone";
    public string specialty = "Opérateur drone";
    public bool startInDroneMode = false;

    [Header("Operator state")]
    [Range(0f, 100f)] public float downHealthPercent = 15f;
    public bool operatorDown = false;
    public bool droneMode = false;
    public bool linkOk = true;
    public float distanceToDrone = 0f;
    public int forwardedOrders = 0;

    private RTSDroneController controller;
    private RTSUnitOrders orders;
    private NavMeshAgent agent;
    private bool hasConsumedOrder = false;
    private Vector3 consumedOrder;

    void Start()
    {
        orders = GetComponent<RTSUnitOrders>();
        agent = GetComponent<NavMeshAgent>();
        droneMode = startInDroneMode;
        BindDrone();
    }

    public bool BindDrone()
    {
        if (drone == null)
        {
            GameObject[] found =
                GameObject.FindGameObjectsWithTag(droneTag);
            foreach (GameObject candidate in found)
            {
                RTSDroneController c =
                    candidate.GetComponent<RTSDroneController>();
                if (c != null && (c.operatorUnit == null
                    || c.operatorUnit == gameObject))
                {
                    drone = candidate;
                    break;
                }
            }
        }
        if (drone == null)
            return false;
        controller = drone.GetComponent<RTSDroneController>();
        if (controller == null)
            return false;
        controller.SetOperator(gameObject);
        return true;
    }

    public RTSDroneController Drone()
    {
        if (controller == null)
            BindDrone();
        return controller;
    }

    public void SetDroneMode(bool value)
    {
        droneMode = value;
        Hud.Alert(value ? "Mode drone : ordres au drone (X pour soldat)"
            : "Mode soldat");
    }

    // Ordres publics (joueur via sélection, IA, scripts de mission).
    public bool OrderDroneMove(Vector3 destination)
    {
        RTSDroneController c = Drone();
        if (c == null || operatorDown)
            return false;
        bool ok = c.FlyTo(destination);
        if (ok)
            forwardedOrders++;
        return ok;
    }

    public bool OrderDroneTakeOff()
    {
        RTSDroneController c = Drone();
        return c != null && !operatorDown && c.TakeOff();
    }

    public bool OrderDroneLand()
    {
        RTSDroneController c = Drone();
        return c != null && c.Land();
    }

    public bool OrderDroneReturn()
    {
        RTSDroneController c = Drone();
        return c != null && c.ReturnHome();
    }

    // Santé de l'opérateur (branchée par le script de santé /
    // secours) : sous le seuil, il est à terre et le drone
    // applique son failsafe ; relevé au-dessus, liaison rétablie.
    public void NotifyHealthPercent(float percent)
    {
        bool down = percent <= downHealthPercent;
        if (down != operatorDown)
            NotifyOperatorDown(down);
    }

    public void NotifyOperatorDown(bool down)
    {
        operatorDown = down;
        RTSDroneController c = Drone();
        if (c != null)
            c.NotifyOperatorDown(down);
        if (down)
            droneMode = false;
    }

    void Update()
    {
        RTSDroneController c = Drone();
        if (c != null)
        {
            linkOk = c.linkOk;
            distanceToDrone = c.distanceToOperator;
        }

        // Mode drone : la destination confirmée dans l'agent de
        // l'opérateur devient un ordre de vol, l'opérateur ne
        // bouge pas (même boîte aux lettres que l'hélicoptère).
        if (droneMode && agent != null && agent.hasPath)
        {
            Vector3 destination = agent.destination;
            bool fresh = !hasConsumedOrder
                || Vector3.Distance(destination, consumedOrder) > 0.01f;
            agent.ResetPath();
            if (orders != null)
                orders.StopOrder();
            if (fresh)
            {
                hasConsumedOrder = true;
                consumedOrder = destination;
                OrderDroneMove(destination);
            }
        }

        if (orders == null || !orders.selected || operatorDown)
            return;
        if (Input.GetKeyDown(KeyCode.X))
            SetDroneMode(!droneMode);
        else if (Input.GetKeyDown(KeyCode.F))
        {
            if (c != null && c.phase == 0)
                OrderDroneTakeOff();
            else
                OrderDroneLand();
        }
        else if (Input.GetKeyDown(KeyCode.G))
            OrderDroneReturn();
    }
}
