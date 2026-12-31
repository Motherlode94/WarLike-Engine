// RTSSoldierAI — agent individuel d'escouade, deux factions, mêmes
// règles. Exécute le slot de formation donné par RTSSquadManager,
// cherche un couvert proche (CoverSnap), lit fatigue (RTSUnitStamina)
// et moral (RTSUnitMorale) sans les dupliquer, déclenche la capacité
// spéciale de sa spécialité (RTSUnitSpecialty). Les 10 clips restent
// pilotés par l'Animator existant : ce script ne publie que les
// paramètres Crouch / Interact configurables dans l'Inspector.
using UnityEngine;
using UnityEngine.AI;
public class RTSSoldierAI : MonoBehaviour
{
    [Header("Identité tactique")]
    [Tooltip("Repli si RTSUnitSpecialty absent : Fusilier, Chef, AntiTank, AA, MachineGunner, Sniper, Grenadier, Commando, JTAC, Radio, Genie, Medic…")]
    public string specialty = "Fusilier";
    [Min(0)] public int experience = 0;
    public bool isLeader = false;
    [Header("Props de chef (promotion à la volée)")]
    public GameObject leaderBeret;
    public GameObject leaderAntenna;
    [Header("Déplacement")]
    [Min(0.1f)] public float baseSpeed = 3.5f;
    [Min(1f)] public float sprintFactor = 1.6f;
    [Range(0.1f,1f)] public float carrySpeedFactor = 0.55f;
    [Header("Couvert (CoverSnap)")]
    public string coverTag = "Cover";
    [Range(1f,8f)] public float coverSearchRadius = 4.5f;
    [Min(0.1f)] public float coverStandOff = 0.8f;
    [Header("Animation (paramètres Animator)")]
    public string crouchParam = "Crouch";
    public string interactParam = "Interact";
    [Header("État (lecture)")]
    public int currentOrder = 0;
    public bool downed = false;
    public bool surrendered = false;
    public bool crouched = false;
    public bool inCover = false;
    public bool carryingWounded = false;
    public bool hasSlot = false;
    public string assignedTargetKind = "";
    public string assignedTargetName = "";
    public string specialAbilityName = "";
    public int specialUses = 0;
    public float moralePercent = 100f;
    public float staminaPercent = 100f;
    public float currentSpeed = 0f;
    private Vector3 slot;
    private NavMeshAgent agent;
    private Animator animator;
    void Awake()
    {
        agent = GetComponent<NavMeshAgent>();
        animator = GetComponent<Animator>();
        ApplyLeaderProps();
    }
    public string SpecialtyName()
    {
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec != null && spec.specialty != "") return spec.specialty;
        return specialty;
    }
    public bool IsDowned()
    {
        if (downed) return true;
        RTSUnitRescue rescue = GetComponent<RTSUnitRescue>();
        if (rescue != null && (rescue.downed || rescue.dead)) return true;
        RTSUnitHealth health = GetComponent<RTSUnitHealth>();
        if (health != null && health.defeated) return true;
        RTSUnitIdentity id = GetComponent<RTSUnitIdentity>();
        if (id != null && !id.alive) return true;
        return false;
    }
    public bool IsPanicking()
    {
        RTSUnitMorale morale = GetComponent<RTSUnitMorale>();
        return morale != null && morale.IsPanicking();
    }
    public bool AcceptsOrders()
    {
        if (IsDowned() || surrendered) return false;
        RTSUnitMorale morale = GetComponent<RTSUnitMorale>();
        return morale == null || morale.AcceptsOrders();
    }
    // Vitesse plafond de ce soldat : fatigue et portage la brident,
    // l'escouade entière s'aligne sur le membre le plus lent.
    public float SpeedLimit(bool sprint)
    {
        float speed = baseSpeed;
        RTSUnitStamina stamina = GetComponent<RTSUnitStamina>();
        if (stamina != null) speed = speed * stamina.SpeedFactor();
        if (carryingWounded) speed = speed * carrySpeedFactor;
        if (sprint && (stamina == null || stamina.CanSprint()))
            speed = speed * sprintFactor;
        return speed;
    }
    public void SetSlot(Vector3 destination, int order, float squadSpeed)
    {
        slot = destination;
        hasSlot = true;
        currentOrder = order;
        currentSpeed = Mathf.Max(0.1f, squadSpeed);
        if (agent != null)
        {
            agent.speed = currentSpeed;
            agent.SetDestination(destination);
        }
        RTSUnitStamina stamina = GetComponent<RTSUnitStamina>();
        if (stamina != null)
        {
            stamina.SetSprinting(order == 2);
            stamina.SetCarrying(carryingWounded);
        }
        SetCrouched(order == 4);
    }
    // Rafraîchissement périodique par le manager : la fatigue
    // évolue pendant le déplacement (épuisement ~10 s de sprint),
    // agent.speed doit suivre sans nouvel ordre.
    public void ApplySquadSpeed(float squadSpeed)
    {
        if (!hasSlot || surrendered || IsDowned()) return;
        currentSpeed = Mathf.Max(0.1f, squadSpeed);
        if (agent != null) agent.speed = currentSpeed;
    }
    public void StopAtSlot()
    {
        if (agent != null) agent.ResetPath();
    }
    public void SetCrouched(bool value)
    {
        crouched = value;
        if (animator != null) animator.SetBool(crouchParam, value);
    }
    // CoverSnap : couvert bas dans le rayon Inspector autour du slot ;
    // trouvé = poste derrière le couvert + Crouch, sinon Crouch sur
    // place pour réduire la silhouette. Retourne true si couvert pris.
    public bool SnapToCover()
    {
        Vector3 origin = hasSlot ? slot : transform.position;
        GameObject[] covers = GameObject.FindGameObjectsWithTag(coverTag);
        GameObject best = null;
        float bestDist = coverSearchRadius;
        foreach (GameObject cover in covers)
        {
            float d = Vector3.Distance(origin, cover.transform.position);
            if (d <= bestDist) { bestDist = d; best = cover; }
        }
        SetCrouched(true);
        if (best == null) { inCover = false; return false; }
        Vector3 away = origin - best.transform.position;
        away.y = 0f;
        if (away.magnitude < 0.01f) away = new Vector3(0f, 0f, 1f);
        Vector3 post = best.transform.position + away.normalized * coverStandOff;
        post.y = origin.y;
        slot = post;
        hasSlot = true;
        inCover = true;
        if (agent != null) agent.SetDestination(post);
        return true;
    }
    public void AssignTarget(string kind, string targetName)
    {
        assignedTargetKind = kind;
        assignedTargetName = targetName;
    }
    public string SpecialAbilityForSpecialty()
    {
        string s = SpecialtyName();
        if (s == "Grenadier") return "grenade40";
        if (s == "Commando") return "c4";
        if (s == "JTAC" || s == "Radio") return "designate";
        if (s == "Genie" || s == "Engineer") return "repair";
        if (s == "Medic" || s == "Medecin") return "heal";
        if (s == "AA" || s == "AntiAir") return "manpads";
        if (s == "AntiTank") return "rocket";
        if (s == "MachineGunner") return "suppress";
        if (s == "Sniper") return "precision";
        if (s == "Chef" || s == "SquadLeader") return "rally";
        return "";
    }
    // Capacité spéciale contextuelle : recharge lue sur
    // RTSUnitSpecialty quand présent, clip Interact publié.
    public bool UseSpecialAbility()
    {
        if (!AcceptsOrders()) return false;
        string ability = SpecialAbilityForSpecialty();
        if (ability == "") return false;
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec != null && !spec.ConsumeAbility()) return false;
        specialAbilityName = ability;
        specialUses++;
        if (animator != null) animator.SetBool(interactParam, true);
        return true;
    }
    public void PromoteToLeader()
    {
        isLeader = true;
        specialty = "Chef";
        // Synchroniser le composant : SpecialtyName() le préfère
        // au champ de repli, la matrice de cibles et la capacité
        // « rally » doivent voir le nouveau chef.
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec != null)
        {
            spec.specialty = "Chef";
            spec.canRally = true;
        }
        RTSUnitIdentity id = GetComponent<RTSUnitIdentity>();
        if (id != null) id.SetRole("Chef");
        ApplyLeaderProps();
    }
    public void DemoteLeader()
    {
        isLeader = false;
        ApplyLeaderProps();
    }
    private void ApplyLeaderProps()
    {
        if (leaderBeret != null) leaderBeret.SetActive(isLeader);
        if (leaderAntenna != null) leaderAntenna.SetActive(isLeader);
    }
    public void NotifyDowned(bool value) { downed = value; }
    public void Surrender()
    {
        surrendered = true;
        currentOrder = 0;
        StopAtSlot();
        SetCrouched(false);
    }
    void Update()
    {
        RTSUnitMorale morale = GetComponent<RTSUnitMorale>();
        if (morale != null) moralePercent = morale.moralePercent;
        RTSUnitStamina stamina = GetComponent<RTSUnitStamina>();
        if (stamina != null) staminaPercent = stamina.staminaPercent;
        if (animator != null && specialUses > 0)
            animator.SetBool(interactParam, false);
    }
}
