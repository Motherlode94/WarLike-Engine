// RTSDroneController — drone RTS dirigé par un soldat opérateur.
//
// À attacher à un drone déjà présent dans la scène (catalogue
// WarLike Drones : quadricoptère, VTOL, FPV...), visible et
// modifiable avant Play. Le drone est rattaché à son opérateur
// (RTSDroneOperator sur le soldat) : c'est l'opérateur qui reçoit
// les ordres du joueur, ce contrôleur ne fait que voler.
//
// Vol : décollage vertical, stationnaire, déplacement ordonné à
// altitude au-dessus du sol réel (Navigation.GroundHeight, suivi
// de terrain comme l'hélicoptère), atterrissage vertical.
// Batterie : drain en vol, recharge au sol ; sous le seuil bas,
// retour automatique vers l'opérateur (ou le point de départ).
// Liaison : au-delà de linkRange de l'opérateur, ou si
// l'opérateur est à terre/mort, comportement Inspector
// (0 = stationnaire puis retour, 1 = retour immédiat,
// 2 = pose sur place). Deux factions, mêmes règles.
// Observation : compte les unités adverses dans
// observationRadius et publie observedEnemies / nearestEnemyDistance
// (lisibles par le HUD et les scripts de mission) ; aucun tir ici.
using UnityEngine;
using UnityEngine.AI;

public class RTSDroneController : MonoBehaviour
{
    [Header("Operator link")]
    public GameObject operatorUnit;
    [Min(10f)] public float linkRange = 120f;
    [Tooltip("0 stationnaire puis retour, 1 retour immédiat, 2 pose sur place")]
    [Range(0, 2)] public int linkLostBehavior = 0;
    [Min(0f)] public float linkLostHoverSeconds = 5f;
    [Range(0, 2)] public int operatorDownBehavior = 1;

    [Header("Flight (Inspector)")]
    [Min(1f)] public float cruiseAltitude = 14f;
    [Min(0.1f)] public float moveSpeed = 16f;
    [Min(0.1f)] public float climbSpeed = 5f;
    [Min(0.1f)] public float descentSpeed = 3f;
    [Min(1f)] public float angularSpeed = 120f;
    [Min(0.1f)] public float arrivalRadius = 0.6f;
    public float landedHeightOffset = 0.4f;
    public float fallbackGroundHeight = 0f;
    [Min(0.1f)] public float spinUpSeconds = 1f;

    [Header("Battery")]
    [Min(1f)] public float maxBattery = 100f;
    public float battery = 100f;
    [Min(0f)] public float drainPerSecond = 0.8f;
    [Min(0f)] public float hoverDrainPerSecond = 0.5f;
    [Min(0f)] public float rechargePerSecond = 4f;
    [Range(0f, 100f)] public float lowBatteryPercent = 20f;
    public bool returnOnLowBattery = true;

    [Header("Observation")]
    [Min(1f)] public float observationRadius = 35f;
    public string unitTag = "RTSUnit";
    public int factionId = 0;
    public string rotorParameter = "rotorSpin";
    public string cameraParameter = "cameraTilt";

    // État publié (HUD / scripts / tests).
    public int phase = 0; // 0 posé, 1 décollage, 2 vol, 3 atterrissage
    public bool airborne = false;
    public bool linkOk = true;
    public bool returningHome = false;
    public float batteryPercent = 100f;
    public float altitudeAboveGround = 0f;
    public float distanceToOperator = 0f;
    public int observedEnemies = 0;
    public float nearestEnemyDistance = -1f;
    public int takeoffCount = 0;
    public int landedCount = 0;
    public int rejectedOrders = 0;
    public string lastRejection = "";
    public string status = "Posé";

    private Animator animator;
    private Vector3 target;
    private Vector3 home;
    private bool hasTarget = false;
    private bool landAfterArrival = false;
    private float rotorSpeed = 0f;
    private float linkLostTimer = 0f;
    private bool operatorDown = false;

    void Start()
    {
        animator = GetComponent<Animator>();
        home = transform.position;
        target = transform.position;
        battery = Mathf.Clamp(battery, 0f, maxBattery);
        RefreshStatus();
    }

    public float GroundY(float x, float z)
    {
        float ground = Navigation.GroundHeight(x, z);
        if (ground <= -999f)
            return fallbackGroundHeight;
        return ground;
    }

    public void SetOperator(GameObject unit) { operatorUnit = unit; }

    // L'opérateur signale son état (à terre / mort / relevé).
    public void NotifyOperatorDown(bool down)
    {
        operatorDown = down;
        if (down && phase == 2)
            ApplyFailsafe(operatorDownBehavior, "Opérateur à terre");
    }

    public bool TakeOff()
    {
        if (phase != 0)
            return true;
        if (operatorDown)
            return Reject("opérateur à terre");
        if (battery <= 0f)
            return Reject("batterie vide");
        phase = 1;
        returningHome = false;
        landAfterArrival = false;
        takeoffCount++;
        RefreshStatus();
        return true;
    }

    // Ordre de déplacement (point au sol visé par l'opérateur).
    public bool FlyTo(Vector3 destination)
    {
        if (operatorDown)
            return Reject("opérateur à terre");
        if (!linkOk && phase == 2)
            return Reject("liaison perdue");
        target = new Vector3(destination.x, 0f, destination.z);
        hasTarget = true;
        landAfterArrival = false;
        returningHome = false;
        if (phase == 0)
            return TakeOff();
        if (phase == 3)
            phase = 2;
        RefreshStatus();
        return true;
    }

    public bool Land()
    {
        if (phase == 0)
            return true;
        Vector3 p = transform.position;
        target = new Vector3(p.x, 0f, p.z);
        hasTarget = true;
        landAfterArrival = true;
        if (phase == 1 || phase == 2)
            phase = 3;
        RefreshStatus();
        return true;
    }

    public bool ReturnHome()
    {
        Vector3 dest = operatorUnit != null
            ? operatorUnit.transform.position : home;
        target = new Vector3(dest.x, 0f, dest.z);
        hasTarget = true;
        landAfterArrival = true;
        returningHome = true;
        if (phase == 0)
            return true;
        if (phase == 3)
            phase = 2;
        RefreshStatus();
        return true;
    }

    private bool Reject(string reason)
    {
        rejectedOrders++;
        lastRejection = reason;
        Hud.Alert("Drone : " + reason);
        return false;
    }

    private void ApplyFailsafe(int behavior, string why)
    {
        if (behavior == 2)
        {
            Land();
            status = why + " — pose sur place";
        }
        else if (behavior == 1)
        {
            ReturnHome();
            status = why + " — retour";
        }
        else
        {
            hasTarget = false;
            status = why + " — stationnaire";
        }
    }

    void Update()
    {
        float dt = Time.deltaTime;
        Vector3 p = transform.position;
        altitudeAboveGround = p.y - GroundY(p.x, p.z);
        airborne = phase != 0;

        // Liaison opérateur.
        if (operatorUnit != null)
        {
            Vector3 o = operatorUnit.transform.position;
            float dx = p.x - o.x;
            float dz = p.z - o.z;
            distanceToOperator = Mathf.Sqrt(dx * dx + dz * dz);
            bool wasOk = linkOk;
            linkOk = distanceToOperator <= linkRange && !operatorDown;
            if (!linkOk && wasOk && phase == 2 && !returningHome)
            {
                linkLostTimer = 0f;
                if (linkLostBehavior != 0)
                    ApplyFailsafe(linkLostBehavior, "Liaison perdue");
                else
                    status = "Liaison perdue — stationnaire";
            }
            if (!linkOk && phase == 2 && linkLostBehavior == 0
                && !returningHome && !operatorDown)
            {
                linkLostTimer += dt;
                if (linkLostTimer >= linkLostHoverSeconds)
                    ApplyFailsafe(1, "Liaison perdue");
            }
            if (linkOk)
                linkLostTimer = 0f;
        }

        // Batterie.
        if (phase == 2)
            battery -= (hasTarget ? drainPerSecond
                : hoverDrainPerSecond) * dt;
        else if (phase == 1 || phase == 3)
            battery -= drainPerSecond * dt;
        else
            battery += rechargePerSecond * dt;
        battery = Mathf.Clamp(battery, 0f, maxBattery);
        batteryPercent = maxBattery > 0f
            ? 100f * battery / maxBattery : 0f;
        if (returnOnLowBattery && phase == 2 && !returningHome
            && batteryPercent <= lowBatteryPercent)
        {
            ReturnHome();
            Hud.Alert("Drone : batterie faible, retour");
        }
        if (battery <= 0f && phase == 2)
            Land();

        // Vol.
        if (phase == 0)
        {
            rotorSpeed = Mathf.Max(0f, rotorSpeed - dt / spinUpSeconds);
        }
        else if (phase == 1)
        {
            rotorSpeed = Mathf.Min(1f, rotorSpeed + dt / spinUpSeconds);
            float cruiseY = GroundY(p.x, p.z) + cruiseAltitude;
            MoveVertical(cruiseY, climbSpeed, dt);
            if (rotorSpeed >= 1f
                && transform.position.y >= cruiseY - 0.3f)
                phase = 2;
        }
        else if (phase == 2)
        {
            rotorSpeed = 1f;
            Cruise(dt);
        }
        else if (phase == 3)
        {
            rotorSpeed = 1f;
            float landedY = GroundY(p.x, p.z) + landedHeightOffset;
            MoveVertical(landedY, descentSpeed, dt);
            if (transform.position.y <= landedY + 0.02f)
            {
                Vector3 q = transform.position;
                transform.position = new Vector3(q.x, landedY, q.z);
                phase = 0;
                hasTarget = false;
                returningHome = false;
                landedCount++;
                home = transform.position;
            }
        }

        Observe();
        RefreshStatus();
        if (animator != null)
        {
            animator.SetBool(rotorParameter, rotorSpeed > 0.05f);
            animator.SetBool(cameraParameter, phase == 2);
        }
    }

    private void Cruise(float dt)
    {
        Vector3 p = transform.position;
        float cruiseY = GroundY(p.x, p.z) + cruiseAltitude;
        MoveVertical(cruiseY, climbSpeed, dt);
        if (!hasTarget)
            return;
        p = transform.position;
        float dx = target.x - p.x;
        float dz = target.z - p.z;
        float dist = Mathf.Sqrt(dx * dx + dz * dz);
        if (dist <= arrivalRadius)
        {
            hasTarget = false;
            if (landAfterArrival)
                phase = 3;
            return;
        }
        float step = Mathf.Min(dist, moveSpeed * dt);
        float nx = p.x + dx / dist * step;
        float nz = p.z + dz / dist * step;
        transform.position = new Vector3(nx, transform.position.y, nz);
        // Cap dans la convention moteur (+Z avant, lacet horaire).
        float yaw = Mathf.Atan2(-dx, dz) * Mathf.Rad2Deg;
        Vector3 e = transform.eulerAngles;
        transform.eulerAngles = new Vector3(e.x,
            Mathf.MoveTowardsAngle(e.y, yaw, angularSpeed * dt), e.z);
    }

    private void MoveVertical(float targetY, float speed, float dt)
    {
        Vector3 p = transform.position;
        float y = Mathf.MoveTowards(p.y, targetY, speed * dt);
        transform.position = new Vector3(p.x, y, p.z);
    }

    private void Observe()
    {
        observedEnemies = 0;
        nearestEnemyDistance = -1f;
        if (phase != 2)
            return;
        Vector3 p = transform.position;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            if (unit == gameObject || unit == operatorUnit)
                continue;
            RTSUnitIdentity identity =
                unit.GetComponent<RTSUnitIdentity>();
            if (identity != null && identity.factionId == factionId)
                continue;
            if (identity != null && !identity.alive)
                continue;
            Vector3 u = unit.transform.position;
            float dx = u.x - p.x;
            float dz = u.z - p.z;
            float dist = Mathf.Sqrt(dx * dx + dz * dz);
            if (dist <= observationRadius)
            {
                observedEnemies++;
                if (nearestEnemyDistance < 0f
                    || dist < nearestEnemyDistance)
                    nearestEnemyDistance = dist;
            }
        }
    }

    private void RefreshStatus()
    {
        if (phase == 0) status = "Posé";
        else if (phase == 1) status = "Décollage";
        else if (phase == 3) status = "Atterrissage";
        else if (returningHome) status = "Retour opérateur";
        else if (hasTarget) status = "En route";
        else status = "Stationnaire";
    }
}
