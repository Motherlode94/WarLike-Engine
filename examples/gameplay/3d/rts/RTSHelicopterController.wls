// RTSHelicopterController — hélicoptère de transport pilotable en RTS.
//
// Script de jeu réutilisable (aucune valeur de scène dans le code) :
// à attacher à un hélicoptère déjà présent dans la scène, à côté de
// RTSUnitIdentity / RTSUnitOrders / RTSUnitHealth / RTSUnitStance
// (sélection, escouades, HUD et mini-carte existants fonctionnent
// alors tels quels) et d'un NavMeshAgent. L'agent ne déplace PAS
// l'appareil : le contrôleur le maintient arrêté (isStopped) et ne
// s'en sert que comme boîte aux lettres d'ordres — l'aperçu de
// destination du joueur (fantôme vert/rouge, refus eau profonde /
// pente / place occupée) et la confirmation native écrivent la
// destination dans l'agent, ce contrôleur la lit et vole lui-même.
// Un agent terrestre collerait l'appareil au sol et contournerait
// les bâtiments : inadapté au vol, d'où ce contrôleur aérien séparé.
//
// Cycle de vol : portes fermées → rotor au régime (clip RotorSpin,
// vitesse d'Animator synchronisée sur le régime) → décollage
// vertical → croisière à altitude au-dessus du sol réel
// (Navigation.GroundHeight, suivi de terrain) → approche freinée →
// descente verticale → posé, rotor qui retombe, portes qui
// s'ouvrent. Le graphe Animator livré avec l'asset est mono-couche :
// RotorSpin et DoorsOpen ne peuvent pas jouer ensemble, la séquence
// ci-dessus est donc réelle et visible, pas un fondu caché.
//
// Atterrissage : destination libre du joueur ou zone d'atterrissage
// éditable (RTSLandingZone, tag configurable) vers laquelle un ordre
// proche est aimanté. Une destination est refusée — ordre rejeté,
// alerte HUD, l'appareil ne part pas / garde son plan — si le sol
// réel est en pente au-delà de maxSlopeDegrees, sous plus de
// maxWaterDepth d'eau, trop accidenté sur l'emprise, ou occupé par
// un obstacle plus haut que obstacleClearance (bâtiment, couvert,
// unité au sol). Aucun décor ni HUD n'est créé ici.
//
// Embarquement : comme RTSVehicleController, les passagers sont
// masqués à bord (intérieur non modélisé) et réapparaissent au point
// de sortie, uniquement posé, jamais en vol. Véhicule sélectionné :
// touche B = embarquer les fantassins alliés proches, V = débarquer.
using UnityEngine;
using UnityEngine.AI;

public class RTSHelicopterController : MonoBehaviour
{
    [Header("Transport")]
    [Min(0)] public int capacity = 8;
    [Min(0.5f)] public float embarkRadius = 14f;
    [Min(0.5f)] public float disembarkSpacing = 1.6f;
    [Min(0f)] public float disembarkClearance = 3f;
    [Min(1f)] public float vehicleLength = 14f;
    public string passengerTag = "RTSUnit";
    public string vehicleTag = "Vehicle";
    public GameObject exitPoint;
    public bool boardKeys = true;

    [Header("Flight (Inspector)")]
    [Min(1f)] public float cruiseAltitude = 18f;
    [Min(0.1f)] public float moveSpeed = 22f;
    [Min(0.1f)] public float acceleration = 5f;
    [Min(1f)] public float angularSpeed = 55f;
    [Min(0.1f)] public float climbSpeed = 4f;
    [Min(0.1f)] public float descentSpeed = 2.5f;
    [Min(0.1f)] public float arrivalRadius = 0.8f;
    [Tooltip("Hauteur du pivot (centre de l'emprise) au-dessus du sol une fois posé.")]
    public float landedHeightOffset = 2.5f;
    [Tooltip("Hauteur du pivot d'un passager au-dessus du sol au débarquement.")]
    public float disembarkHeightOffset = 1f;
    [Tooltip("Sol de repli si la scène n'a pas de heightfield Gaia.")]
    public float fallbackGroundHeight = 0f;
    [Tooltip("Écart pivot → centre de l'emprise au sol, en mètres monde.")]
    public float centerOffsetX = 0f;
    public float centerOffsetZ = 0f;

    [Header("Rotor and doors")]
    [Min(0.1f)] public float spinUpSeconds = 3f;
    [Min(0.1f)] public float spinDownSeconds = 4f;
    [Min(0f)] public float doorSeconds = 1.2f;
    public string rotorParameter = "rotorSpin";
    public string tailRotorParameter = "tailRotorSpin";
    public string doorsParameter = "doorsOpen";

    [Header("Landing validation")]
    [Min(1f)] public float landingRadius = 6f;
    [Range(1f, 60f)] public float maxSlopeDegrees = 12f;
    [Min(0f)] public float maxWaterDepth = 0.25f;
    [Min(0f)] public float maxGroundSpread = 2.5f;
    [Min(0f)] public float obstacleClearance = 1.2f;
    public string landingZoneTag = "LandingZone";
    [Min(0f)] public float zoneSnapRadius = 6f;

    [Header("Status")]
    public string stateName = "Landed";
    public int phase = 0;
    public bool airborne = false;
    public bool doorsOpen = false;
    public float rotorSpeed = 0f;
    public float currentSpeed = 0f;
    public float altitudeAboveGround = 0f;
    public int passengerCount = 0;
    public int embarkedTotal = 0;
    public int disembarkedTotal = 0;
    public int takeoffCount = 0;
    public int landedCount = 0;
    public int rejectedOrders = 0;
    public string lastRejection = "";
    public string targetZoneName = "";

    // Phases : 0 posé, 1 montée en régime, 2 décollage, 3 croisière,
    // 4 atterrissage.
    private GameObject[] passengers = new GameObject[32];
    private NavMeshAgent agent;
    private Animator animator;
    private RTSUnitIdentity identity;
    private RTSUnitOrders orders;
    private RTSUnitHealth health;
    private Vector3 target;
    private float targetGround = 0f;
    private float velocityX = 0f;
    private float velocityZ = 0f;
    private float doorTimer = 0f;
    private bool hasConsumedOrder = false;
    private Vector3 consumedOrder;
    private bool emergency = false;

    void Start()
    {
        agent = GetComponent<NavMeshAgent>();
        animator = GetComponent<Animator>();
        identity = GetComponent<RTSUnitIdentity>();
        orders = GetComponent<RTSUnitOrders>();
        health = GetComponent<RTSUnitHealth>();
        if (agent != null)
        {
            // L'agent reçoit les ordres, il ne pilote jamais l'appareil.
            agent.isStopped = true;
            agent.updateRotation = false;
            agent.speed = moveSpeed;
            agent.acceleration = acceleration;
            agent.angularSpeed = angularSpeed;
        }
        target = Center();
        targetGround = GroundY(target.x, target.z);
        RefreshStatus();
    }

    // Centre de l'emprise au sol (le point que vise un ordre joueur).
    public Vector3 Center()
    {
        Vector3 p = transform.position;
        return new Vector3(p.x + centerOffsetX, p.y, p.z + centerOffsetZ);
    }

    public float GroundY(float x, float z)
    {
        float ground = Navigation.GroundHeight(x, z);
        if (ground <= -999f)
            return fallbackGroundHeight;
        return ground;
    }

    // ---- Ordres ----------------------------------------------------

    // Ordre de vol vers un centre d'atterrissage. Refusé (false,
    // alerte, aucun départ) si la zone est invalide.
    public bool FlyTo(Vector3 destination)
    {
        if (health != null && !health.IsAlive())
            return Reject("appareil hors de combat");
        Vector3 center = new Vector3(destination.x, 0f, destination.z);
        string zoneName = "";
        GameObject[] zones = GameObject.FindGameObjectsWithTag(landingZoneTag);
        foreach (GameObject zoneObject in zones)
        {
            RTSLandingZone zone = zoneObject.GetComponent<RTSLandingZone>();
            if (zone == null || !zone.active)
                continue;
            Vector3 zonePos = zoneObject.transform.position;
            float distance = Mathf.Sqrt(
                (center.x - zonePos.x) * (center.x - zonePos.x)
                + (center.z - zonePos.z) * (center.z - zonePos.z));
            if (distance <= zone.radius + zoneSnapRadius)
            {
                center = new Vector3(zonePos.x, 0f, zonePos.z);
                zoneName = zone.zoneName;
                zone.lastUsed++;
                break;
            }
        }
        string refusal = LandingRefusal(center);
        if (refusal != "")
            return Reject(refusal);
        target = center;
        targetGround = GroundY(center.x, center.z);
        targetZoneName = zoneName;
        emergency = false;
        if (orders != null)
        {
            orders.currentDestination =
                new Vector3(center.x, targetGround, center.z);
            orders.currentOrder = "Fly";
            orders.moving = true;
        }
        if (phase == 0)
        {
            phase = 1;
            doorTimer = doorsOpen ? doorSeconds : 0f;
            doorsOpen = false;
        }
        else if (phase == 4)
            phase = 3;
        RefreshStatus();
        return true;
    }

    private bool Reject(string reason)
    {
        rejectedOrders++;
        lastRejection = reason;
        Hud.Alert("Atterrissage refusé : " + reason);
        if (phase == 0 && orders != null)
            orders.StopOrder();
        return false;
    }

    // "" si l'emprise est posable, sinon la raison du refus, mesurée
    // sur le sol réel (pente, eau, relief) et les colliders présents.
    public string LandingRefusal(Vector3 center)
    {
        float ground = GroundY(center.x, center.z);
        float lowest = ground;
        float highest = ground;
        for (int i = 0; i < 5; i++)
        {
            float px = center.x;
            float pz = center.z;
            if (i == 1) px += landingRadius * 0.7f;
            if (i == 2) px -= landingRadius * 0.7f;
            if (i == 3) pz += landingRadius * 0.7f;
            if (i == 4) pz -= landingRadius * 0.7f;
            if (Navigation.GroundSlope(px, pz) > maxSlopeDegrees)
                return "pente trop forte";
            if (Navigation.WaterDepth(px, pz) > maxWaterDepth)
                return "eau trop profonde";
            float sample = GroundY(px, pz);
            lowest = Mathf.Min(lowest, sample);
            highest = Mathf.Max(highest, sample);
        }
        if (highest - lowest > maxGroundSpread)
            return "terrain trop accidenté";
        // Obstacles : un collider qui dépasse du sol de plus que la
        // garde (bâtiment, couvert, unité) interdit la pose. Le sol
        // lui-même et les marques basses restent sous la garde.
        for (int i = 0; i < 5; i++)
        {
            float px = center.x;
            float pz = center.z;
            if (i == 1) px += landingRadius * 0.7f;
            if (i == 2) px -= landingRadius * 0.7f;
            if (i == 3) pz += landingRadius * 0.7f;
            if (i == 4) pz -= landingRadius * 0.7f;
            Vector3 origin = new Vector3(px, ground + 40f, pz);
            RaycastHit[] hits = Physics.RaycastAll(
                origin, Vector3.down, 45f);
            foreach (RaycastHit hit in hits)
            {
                if (hit.point.y > ground + obstacleClearance
                    && hit.point.y < ground + 39f)
                    return "zone occupée par un obstacle";
            }
        }
        return "";
    }

    public bool CanLandAt(Vector3 destination)
    {
        return LandingRefusal(
            new Vector3(destination.x, 0f, destination.z)) == "";
    }

    // ---- Boucle de vol ---------------------------------------------

    void Update()
    {
        if (agent != null)
        {
            agent.isStopped = true;
            agent.updateRotation = false;
            // Ordre natif du joueur (aperçu confirmé, MoveTo) : la
            // destination écrite dans l'agent devient un ordre de vol.
            if (agent.hasPath)
            {
                Vector3 destination = agent.destination;
                bool fresh = !hasConsumedOrder
                    || Vector3.Distance(destination, consumedOrder) > 0.01f;
                agent.ResetPath();
                if (fresh)
                {
                    hasConsumedOrder = true;
                    consumedOrder = destination;
                    FlyTo(destination);
                }
            }
        }
        // Ordre « tenir » du HUD pendant le vol : se poser sur place
        // si le sol le permet, sinon terminer le plan en cours.
        if (phase >= 2 && orders != null && !orders.moving
            && orders.currentOrder == "Idle" && !emergency)
        {
            Vector3 here = Center();
            if (LandingRefusal(here) == "")
            {
                target = new Vector3(here.x, 0f, here.z);
                targetGround = GroundY(here.x, here.z);
                targetZoneName = "";
                orders.currentDestination =
                    new Vector3(here.x, targetGround, here.z);
                orders.currentOrder = "Fly";
                orders.moving = true;
                phase = 3;
            }
            else
            {
                orders.currentOrder = "Fly";
                orders.moving = true;
                Hud.Alert("Pose sur place refusée : sol invalide");
            }
        }
        // Détruit en vol : descente d'urgence sur place, passagers
        // débarqués une fois posé plutôt que perdus avec la coque.
        if (health != null && !health.IsAlive() && phase >= 2 && !emergency)
        {
            emergency = true;
            Vector3 here = Center();
            target = new Vector3(here.x, 0f, here.z);
            targetGround = GroundY(here.x, here.z);
            phase = 4;
            velocityX = 0f;
            velocityZ = 0f;
        }

        float dt = Time.deltaTime;
        if (phase == 0)
        {
            rotorSpeed = Mathf.Max(0f, rotorSpeed - dt / spinDownSeconds);
            velocityX = 0f;
            velocityZ = 0f;
            if (health != null && !health.IsAlive() && passengerCount > 0)
                DisembarkAll();
        }
        else if (phase == 1)
        {
            if (doorTimer > 0f)
                doorTimer -= dt;
            else
            {
                rotorSpeed = Mathf.Min(1f, rotorSpeed + dt / spinUpSeconds);
                if (rotorSpeed >= 1f)
                {
                    phase = 2;
                    takeoffCount++;
                }
            }
        }
        else if (phase == 2)
        {
            rotorSpeed = 1f;
            Vector3 center = Center();
            float cruiseY = CruiseY(center);
            MoveVertical(cruiseY, climbSpeed, dt);
            if (transform.position.y >= cruiseY - 0.4f)
                phase = 3;
        }
        else if (phase == 3)
        {
            rotorSpeed = 1f;
            Cruise(dt);
        }
        else if (phase == 4)
        {
            rotorSpeed = emergency
                ? Mathf.Max(0.35f, rotorSpeed - dt / spinDownSeconds)
                : 1f;
            float landedY = targetGround + landedHeightOffset;
            MoveVertical(landedY, descentSpeed, dt);
            if (transform.position.y <= landedY + 0.02f)
            {
                Vector3 p = transform.position;
                transform.position = new Vector3(p.x, landedY, p.z);
                phase = 0;
                landedCount++;
                doorsOpen = true;
                if (orders != null)
                    orders.StopOrder();
                if (emergency && passengerCount > 0)
                    DisembarkAll();
                emergency = false;
            }
        }
        RefreshStatus();
        RefreshAnimator();
        if (!boardKeys || orders == null || !orders.selected)
            return;
        if (Input.GetKeyDown(KeyCode.B))
        {
            if (phase == 0)
            {
                if (BoardNearby() == 0)
                    Hud.Alert("Aucun fantassin allié à portée d'embarquement");
            }
            else
                Hud.Alert("Embarquement impossible en vol");
        }
        else if (Input.GetKeyDown(KeyCode.V))
        {
            if (phase == 0)
                DisembarkAll();
            else
                Hud.Alert("Débarquement impossible en vol");
        }
    }

    private float CruiseY(Vector3 center)
    {
        float below = GroundY(center.x, center.z);
        return Mathf.Max(below, targetGround) + cruiseAltitude
            + landedHeightOffset;
    }

    private void MoveVertical(float wantedY, float speed, float dt)
    {
        Vector3 p = transform.position;
        float step = Mathf.Clamp(wantedY - p.y, -speed * dt, speed * dt);
        transform.position = new Vector3(p.x, p.y + step, p.z);
    }

    private void Cruise(float dt)
    {
        Vector3 center = Center();
        float dx = target.x - center.x;
        float dz = target.z - center.z;
        float distance = Mathf.Sqrt(dx * dx + dz * dz);
        // Freinage : vitesse voulue bornée pour s'arrêter sur la zone.
        float wanted = Mathf.Min(moveSpeed,
            Mathf.Sqrt(2f * acceleration * Mathf.Max(0f, distance)));
        float wantedX = distance > 0.01f ? dx / distance * wanted : 0f;
        float wantedZ = distance > 0.01f ? dz / distance * wanted : 0f;
        float dvx = wantedX - velocityX;
        float dvz = wantedZ - velocityZ;
        float dv = Mathf.Sqrt(dvx * dvx + dvz * dvz);
        float maxStep = acceleration * dt;
        if (dv <= maxStep)
        {
            velocityX = wantedX;
            velocityZ = wantedZ;
        }
        else
        {
            velocityX += dvx / dv * maxStep;
            velocityZ += dvz / dv * maxStep;
        }
        Vector3 p = transform.position;
        transform.position = new Vector3(
            p.x + velocityX * dt, p.y, p.z + velocityZ * dt);
        // Suivi de terrain à l'altitude de croisière.
        float cruiseY = CruiseY(Center());
        float verticalSpeed = cruiseY > transform.position.y
            ? climbSpeed : descentSpeed;
        MoveVertical(cruiseY, verticalSpeed, dt);
        // Cap vers la vitesse, à la vitesse angulaire Inspector.
        float speed = Mathf.Sqrt(velocityX * velocityX + velocityZ * velocityZ);
        if (speed > 0.5f)
        {
            float wantedYaw = Mathf.Atan2(velocityX, velocityZ)
                * Mathf.Rad2Deg;
            Vector3 euler = transform.eulerAngles;
            float yaw = Mathf.MoveTowardsAngle(
                euler.y, wantedYaw, angularSpeed * dt);
            transform.eulerAngles = new Vector3(0f, yaw, 0f);
        }
        if (distance <= arrivalRadius && speed <= 1.6f)
        {
            velocityX = 0f;
            velocityZ = 0f;
            phase = 4;
        }
    }

    private void RefreshStatus()
    {
        airborne = phase >= 2;
        stateName = phase == 0 ? "Landed"
            : phase == 1 ? "SpinUp"
            : phase == 2 ? "Takeoff"
            : phase == 3 ? "Cruise" : "Landing";
        currentSpeed = Mathf.Sqrt(velocityX * velocityX + velocityZ * velocityZ);
        Vector3 center = Center();
        altitudeAboveGround = transform.position.y
            - landedHeightOffset - GroundY(center.x, center.z);
    }

    private void RefreshAnimator()
    {
        if (animator == null)
            return;
        bool spinning = rotorSpeed > 0.02f;
        animator.SetBool(rotorParameter, spinning);
        animator.SetBool(tailRotorParameter, spinning);
        animator.SetBool(doorsParameter, doorsOpen && !spinning);
        // Régime synchronisé : le clip RotorSpin tourne à la vitesse
        // du rotor pendant la montée/descente en régime.
        animator.speed = spinning ? Mathf.Max(0.15f, rotorSpeed) : 1f;
    }

    // ---- Passagers (posé uniquement) --------------------------------

    public bool CanBoard(GameObject unit)
    {
        if (phase != 0 || unit == null || unit == gameObject)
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
        Vector3 center = Center();
        Vector3 unitPos = unit.transform.position;
        float distance = Mathf.Sqrt(
            (center.x - unitPos.x) * (center.x - unitPos.x)
            + (center.z - unitPos.z) * (center.z - unitPos.z));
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
        doorsOpen = true;
        unit.SetActive(false);
        return true;
    }

    public int BoardNearby()
    {
        int boarded = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(passengerTag);
        foreach (GameObject unit in units)
        {
            if (Board(unit))
                boarded++;
        }
        if (boarded > 0)
            doorsOpen = true;
        return boarded;
    }

    public Vector3 ExitPosition(int index)
    {
        Vector3 basePoint;
        if (exitPoint != null)
            basePoint = exitPoint.transform.position;
        else
            basePoint = Center()
                - transform.forward * (vehicleLength * 0.5f + disembarkClearance);
        float lateral = (index - (passengerCount - 1) * 0.5f)
            * disembarkSpacing;
        Vector3 exit = basePoint + transform.right * lateral;
        // Les passagers posent le pied sur le sol réel, pas sur le pivot.
        exit.y = GroundY(exit.x, exit.z) + disembarkHeightOffset;
        return exit;
    }

    public int DisembarkAll()
    {
        if (phase != 0)
            return 0;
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
        doorsOpen = true;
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
