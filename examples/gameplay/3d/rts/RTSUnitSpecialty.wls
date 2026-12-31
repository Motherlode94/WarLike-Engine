// RTSUnitSpecialty — spécialité et capacités individuelles, deux
// factions, mêmes règles. La spécialité est un libellé Inspector
// (Médecin, Ingénieur, AA, Grenadier, Radio, Commando, Chef…) ; les
// capacités sont des interrupteurs Inspector lus par les autres
// scripts (RTSMedic, RTSEngineer…) et les ordres contextuels HUD.
using UnityEngine;
public class RTSUnitSpecialty : MonoBehaviour
{
    [Header("Spécialité")]
    public string specialty = "Fusilier";
    [Tooltip("Niveau de maîtrise 1-5, module soins/réparation/vitesse d'action.")]
    [Range(1,5)] public int skillLevel = 1;
    [Header("Capacités")]
    public bool canHeal = false;
    public bool canRevive = false;
    public bool canRepair = false;
    public bool canBuild = false;
    public bool canCarryWounded = true;
    public bool canDesignateTarget = false;
    public bool canBreach = false;
    public bool canRally = false;
    [Header("Recharges (s)")]
    [Min(0f)] public float abilityCooldown = 8f;
    private float cooldownLeft = 0f;
    public float SkillFactor() { return 0.8f + 0.1f * skillLevel; }
    public bool AbilityReady() { return cooldownLeft <= 0f; }
    public bool ConsumeAbility()
    {
        if (!AbilityReady()) return false;
        cooldownLeft = abilityCooldown;
        return true;
    }
    public bool HasCapability(string name)
    {
        if (name == "heal") return canHeal;
        if (name == "revive") return canRevive;
        if (name == "repair") return canRepair;
        if (name == "build") return canBuild;
        if (name == "carry") return canCarryWounded;
        if (name == "designate") return canDesignateTarget;
        if (name == "breach") return canBreach;
        if (name == "rally") return canRally;
        return false;
    }
    void Update()
    { if (cooldownLeft > 0f) cooldownLeft = Mathf.Max(0f, cooldownLeft - Time.deltaTime); }
}
