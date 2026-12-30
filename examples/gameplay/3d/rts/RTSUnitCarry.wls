// RTSUnitCarry — portage synchronisé d'un blessé, deux factions,
// mêmes règles. Le porteur attache le blessé stabilisé (ou à terre si
// autorisé) à un décalage Inspector, avance à vitesse réduite et
// draine son endurance (RTSUnitStamina) ; dépose proprement, y
// compris si le porteur tombe. Position synchronisée chaque frame :
// aucun parentage scène requis, compatible prefabs composites.
using UnityEngine;
public class RTSUnitCarry : MonoBehaviour
{
    [Header("Portage")]
    [Min(0f)] public float pickupRange = 2.5f;
    [Tooltip("Décalage du blessé par rapport au porteur (épaules/dos).")]
    public Vector3 carryOffset = new Vector3(0f, 1.1f, -0.35f);
    [Range(0.1f,1f)] public float speedFactorWhileCarrying = 0.6f;
    [Tooltip("Autoriser le portage d'un blessé non stabilisé (risque saignement).")]
    public bool allowUnstabilized = false;
    [Header("Animation (paramètres Animator)")]
    public string carryingParam = "Carrying";
    public string carriedParam = "Carried";
    [Header("État (lecture)")]
    public bool carrying = false;
    public GameObject carriedUnit;
    private Animator animator;
    void Awake() { animator = GetComponent<Animator>(); }
    public bool CanCarry(GameObject target)
    {
        if (carrying || target == null || target == gameObject) return false;
        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec != null && !spec.canCarryWounded) return false;
        RTSUnitRescue rescue = target.GetComponent<RTSUnitRescue>();
        if (rescue == null || !rescue.NeedsRescue()) return false;
        if (!rescue.stabilized && !allowUnstabilized) return false;
        return Vector3.Distance(transform.position, target.transform.position) <= pickupRange;
    }
    public bool Pickup(GameObject target)
    {
        if (!CanCarry(target)) return false;
        carriedUnit = target; carrying = true;
        RTSUnitStamina stamina = GetComponent<RTSUnitStamina>();
        if (stamina != null) stamina.SetCarrying(true);
        PushAnimator(true);
        SyncPosition();
        return true;
    }
    public GameObject Drop()
    {
        GameObject dropped = carriedUnit;
        carriedUnit = null; carrying = false;
        RTSUnitStamina stamina = GetComponent<RTSUnitStamina>();
        if (stamina != null) stamina.SetCarrying(false);
        PushAnimator(false);
        return dropped;
    }
    public float SpeedFactor() { return carrying ? speedFactorWhileCarrying : 1f; }
    private void PushAnimator(bool value)
    {
        if (animator != null) animator.SetBool(carryingParam, value);
        if (carriedUnit != null)
        {
            Animator other = carriedUnit.GetComponent<Animator>();
            if (other != null) other.SetBool(carriedParam, value);
        }
    }
    private void SyncPosition()
    {
        if (carriedUnit == null) return;
        carriedUnit.transform.position = transform.position + carryOffset;
    }
    void Update()
    {
        if (!carrying) return;
        RTSUnitRescue mine = GetComponent<RTSUnitRescue>();
        if (mine != null && (mine.downed || mine.dead)) { Drop(); return; }
        if (carriedUnit == null) { Drop(); return; }
        SyncPosition();
    }
}
