// RTSAircraftController — aéronefs RTS au-delà du transport :
// hélicoptère d'attaque / éclaireur (stationnaire), convertible
// tiltrotor (stationnaire puis croisière rapide), avion voilure fixe
// (vol avant permanent, virages bornés, pas de stationnaire).
// À attacher à un modèle déjà présent dans la scène (catalogue
// WarLike Aircraft / expansion), visible avant Play. Le transport
// de troupes reste à RTSHelicopterController ; ici : ordres de
// déplacement, altitude au-dessus du sol réel, carburant optionnel,
// retour base. Deux factions, mêmes règles ; l'IA utilise les mêmes
// méthodes publiques. Aucune création au Play.
using UnityEngine;
using UnityEngine.AI;
public class RTSAircraftController : MonoBehaviour
{
    [Header("Type")]
    [Tooltip("0 rotatif, 1 tiltrotor, 2 voilure fixe")]
    [Range(0, 2)] public int aircraftKind = 0;
    public int factionId = 0;

    [Header("Vol (Inspector)")]
    [Min(1f)] public float cruiseAltitude = 22f;
    [Min(0.1f)] public float moveSpeed = 24f;
    [Min(0.1f)] public float minForwardSpeed = 18f;
    [Min(1f)] public float angularSpeed = 60f;
    [Min(0.1f)] public float climbSpeed = 5f;
    [Min(0.1f)] public float descentSpeed = 3f;
    [Min(0.1f)] public float arrivalRadius = 2f;
    public float landedHeightOffset = 1.5f;
    public float fallbackGroundHeight = 0f;
    [Min(0.1f)] public float spinUpSeconds = 2f;

    [Header("Carburant")]
    [Min(1f)] public float maxFuel = 100f;
    public float fuel = 100f;
    [Min(0f)] public float drainPerSecond = 0.35f;
    [Range(0f, 100f)] public float lowFuelPercent = 15f;
    public bool returnOnLowFuel = true;

    public string rotorParameter = "rotorSpin";
    public string nacelleParameter = "nacellesTilt";

    // État publié (HUD / scripts / tests).
    public int phase = 0; // 0 posé, 1 décollage, 2 vol, 3 atterrissage
    public bool airborne = false;
    public bool returningHome = false;
    public float fuelPercent = 100f;
    public float altitudeAboveGround = 0f;
    public float currentSpeed = 0f;
    public float headingDegrees = 0f;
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

    void Start()
    {
        animator = GetComponent<Animator>();
        home = transform.position;
        target = transform.position;
        fuel = Mathf.Clamp(fuel, 0f, maxFuel);
        headingDegrees = transform.eulerAngles.y;
        RefreshStatus();
    }

    public float GroundY(float x, float z)
    {
        float ground = Navigation.GroundHeight(x, z);
        if (ground <= -999f) return fallbackGroundHeight;
        return ground;
    }
    public bool CanHover() { return aircraftKind != 2; }

    private bool Reject(string why)
    {
        rejectedOrders++; lastRejection = why; return false;
    }

    public bool TakeOff()
    {
        if (phase != 0) return true;
        if (fuel <= 0f) return Reject("carburant vide");
        phase = 1; returningHome = false; RefreshStatus();
        return true;
    }

    public bool OrderMove(Vector3 destination)
    {
        if (phase == 0 && !TakeOff()) return false;
        target = destination; hasTarget = true;
        landAfterArrival = false; returningHome = false;
        RefreshStatus();
        return true;
    }

    public bool OrderLand(Vector3 destination)
    {
        if (!CanHover()) return Reject("voilure fixe : piste requise");
        if (phase == 0) return true;
        target = destination; hasTarget = true;
        landAfterArrival = true; RefreshStatus();
        return true;
    }

    public bool ReturnHome()
    {
        if (phase == 0) return true;
        target = home; hasTarget = true; returningHome = true;
        landAfterArrival = CanHover();
        RefreshStatus();
        return true;
    }

    private void RefreshStatus()
    {
        if (phase == 0) status = "Posé";
        else if (phase == 1) status = "Décollage";
        else if (phase == 3) status = "Atterrissage";
        else if (returningHome) status = "Retour base";
        else if (hasTarget) status = "En route";
        else status = CanHover() ? "Stationnaire" : "Patrouille";
    }

    void Update()
    {
        float dt = Time.deltaTime;
        if (dt <= 0f) return;
        Vector3 pos = transform.position;
        float ground = GroundY(pos.x, pos.z);
        altitudeAboveGround = pos.y - ground;
        fuelPercent = maxFuel > 0f ? 100f * fuel / maxFuel : 0f;

        if (phase == 0)
        {
            currentSpeed = 0f; airborne = false;
            rotorSpeed = Mathf.Max(0f, rotorSpeed - dt / spinUpSeconds);
            PublishAnimator();
            return;
        }

        airborne = true;
        rotorSpeed = Mathf.Min(1f, rotorSpeed + dt / spinUpSeconds);
        fuel = Mathf.Max(0f, fuel - drainPerSecond * dt);
        if (returnOnLowFuel && !returningHome
            && fuelPercent <= lowFuelPercent && phase == 2)
            ReturnHome();

        float cruiseY = ground + cruiseAltitude;
        if (phase == 1)
        {
            pos.y = Mathf.MoveTowards(pos.y, cruiseY, climbSpeed * dt);
            if (pos.y >= cruiseY - 0.05f)
            { phase = 2; takeoffCount++; RefreshStatus(); }
            transform.position = pos;
            PublishAnimator();
            return;
        }

        if (phase == 3)
        {
            float landY = GroundY(pos.x, pos.z) + landedHeightOffset;
            pos.y = Mathf.MoveTowards(pos.y, landY, descentSpeed * dt);
            currentSpeed = 0f;
            if (pos.y <= landY + 0.05f)
            {
                phase = 0; airborne = false; hasTarget = false;
                returningHome = false; landedCount++;
                home = pos; RefreshStatus();
            }
            transform.position = pos;
            PublishAnimator();
            return;
        }

        // Phase 2 : vol.
        pos.y = Mathf.MoveTowards(pos.y, cruiseY, climbSpeed * dt);
        float dx = target.x - pos.x;
        float dz = target.z - pos.z;
        float dist = Mathf.Sqrt(dx * dx + dz * dz);
        if (hasTarget && dist <= arrivalRadius)
        {
            hasTarget = false;
            if (landAfterArrival && CanHover())
            { phase = 3; landAfterArrival = false; }
            RefreshStatus();
        }
        if (hasTarget)
        {
            // Cap moteur : avant +Z, lacet horaire (convention #946).
            float desired = Mathf.Atan2(-dx, dz) * Mathf.Rad2Deg;
            float delta = Mathf.DeltaAngle(headingDegrees, desired);
            float turn = Mathf.Clamp(delta, -angularSpeed * dt,
                angularSpeed * dt);
            headingDegrees += turn;
            float speed = moveSpeed;
            if (!CanHover())
                speed = Mathf.Max(minForwardSpeed, moveSpeed);
            // Voilure fixe : avance toujours, même en virage serré.
            float rad = headingDegrees * Mathf.Deg2Rad;
            float fx = -Mathf.Sin(rad);
            float fz = Mathf.Cos(rad);
            if (CanHover())
            {
                float step = Mathf.Min(speed * dt, dist);
                pos.x += dx / Mathf.Max(dist, 0.001f) * step;
                pos.z += dz / Mathf.Max(dist, 0.001f) * step;
                currentSpeed = step / dt;
            }
            else
            {
                pos.x += fx * speed * dt;
                pos.z += fz * speed * dt;
                currentSpeed = speed;
            }
            transform.rotation = Quaternion.Euler(0f, headingDegrees, 0f);
        }
        else if (!CanHover())
        {
            // Patrouille : cercle d'attente à vitesse minimale.
            headingDegrees += angularSpeed * 0.5f * dt;
            float rad = headingDegrees * Mathf.Deg2Rad;
            float speed = Mathf.Max(minForwardSpeed, moveSpeed);
            pos.x += -Mathf.Sin(rad) * speed * dt;
            pos.z += Mathf.Cos(rad) * speed * dt;
            currentSpeed = speed;
            transform.rotation = Quaternion.Euler(0f, headingDegrees, 0f);
        }
        else currentSpeed = 0f;

        transform.position = pos;
        PublishAnimator();
    }

    private void PublishAnimator()
    {
        if (animator == null) return;
        animator.SetFloat(rotorParameter, rotorSpeed);
        if (aircraftKind == 1)
            animator.SetFloat(nacelleParameter,
                phase == 2 && hasTarget ? 1f : 0f);
    }
}
