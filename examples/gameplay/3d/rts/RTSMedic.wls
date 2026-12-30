// RTSMedic — soins et réanimation, deux factions, mêmes règles.
// Canalise un soin à portée (interrompu si la cible sort de portée),
// consomme des charges de trousse, réanime un blessé stabilisé au
// seuil Inspector. Exige canHeal/canRevive sur RTSUnitSpecialty si
// présent. La santé réelle reste à RTSUnitHealth : ce script publie
// healedPercent à appliquer par le système de santé de la scène.
using UnityEngine;
public class RTSMedic : MonoBehaviour
{
    [Header("Soins")]
    [Min(0f)] public float healRange = 3f;
    [Tooltip("Santé % rendue par seconde de canalisation.")]
    [Min(0f)] public float healPerSecond = 8f;
    [Tooltip("Charges de trousse (-1 = illimité).")]
    public int medkitCharges = 6;
    [Tooltip("Santé % minimale après réanimation d'un blessé stabilisé.")]
    [Range(1f,100f)] public float reviveHealthPercent = 35f;
    [Tooltip("Temps de réanimation (s).")]
    [Min(0f)] public float reviveTime = 8f;
    [Header("Animation (paramètre Animator)")]
    public string healingParam = "Healing";
    [Header("État (lecture)")]
    public bool healing = false;
    public float healedPercent = 0f;
    public float reviveProgress = 0f;
    private GameObject target;
    private Animator animator;
    void Awake() { animator = GetComponent<Animator>(); }
    private bool Allowed(bool revive)
    {
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec == null) return true;
        return revive ? spec.canRevive : spec.canHeal;
    }
    public bool StartHealing(GameObject patient)
    {
        if (patient == null || patient == gameObject || !Allowed(false)) return false;
        if (medkitCharges == 0) return false;
        if (Vector3.Distance(transform.position, patient.transform.position) > healRange)
            return false;
        target = patient; healing = true; reviveProgress = 0f;
        if (animator != null) animator.SetBool(healingParam, true);
        return true;
    }
    public void StopHealing()
    {
        healing = false; target = null; reviveProgress = 0f;
        if (animator != null) animator.SetBool(healingParam, false);
    }
    // Réanimation instantanée d'état une fois le canal terminé :
    // le blessé stabilisé se relève au seuil Inspector.
    public bool TryRevive(GameObject patient)
    {
        if (patient == null || !Allowed(true)) return false;
        RTSUnitRescue rescue = patient.GetComponent<RTSUnitRescue>();
        if (rescue == null || !rescue.downed || !rescue.stabilized || rescue.dead)
            return false;
        if (Vector3.Distance(transform.position, patient.transform.position) > healRange)
            return false;
        if (medkitCharges > 0) medkitCharges -= 1;
        rescue.Recover();
        healedPercent += reviveHealthPercent;
        return true;
    }
    public int Refill(int charges)
    {
        if (medkitCharges < 0) return 0;
        medkitCharges += Mathf.Max(0, charges);
        return medkitCharges;
    }
    void Update()
    {
        if (!healing || target == null) return;
        if (Vector3.Distance(transform.position, target.transform.position) > healRange)
        { StopHealing(); return; }
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        float factor = spec != null ? spec.SkillFactor() : 1f;
        RTSUnitRescue rescue = target.GetComponent<RTSUnitRescue>();
        if (rescue != null && rescue.downed)
        {
            // Stabiliser d'abord, puis canaliser la réanimation.
            if (!rescue.stabilized) { rescue.AssistStabilize(gameObject, Time.deltaTime); return; }
            reviveProgress += Time.deltaTime * factor;
            if (reviveProgress >= reviveTime)
            { GameObject patient = target; StopHealing(); TryRevive(patient); }
            return;
        }
        healedPercent += healPerSecond * factor * Time.deltaTime;
    }
}
