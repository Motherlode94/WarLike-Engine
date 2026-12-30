// RTSUnitRescue — secours et stabilisation d'un blessé, deux factions,
// mêmes règles. État : sain → blessé grave (à terre, saignement) →
// stabilisé (secouriste proche pendant stabilizeTime) → évacué/soigné.
// Le saignement borne le temps de secours ; RTSMedic soigne/réanime,
// RTSUnitCarry évacue. Animations : paramètres Animator configurables
// (défauts Downed/Stabilized), clips assignés par l'auteur en scène.
using UnityEngine;
public class RTSUnitRescue : MonoBehaviour
{
    [Header("Blessure")]
    [Tooltip("Santé % sous laquelle l'unité tombe à terre au lieu de mourir.")]
    [Range(0f,100f)] public float downedThreshold = 15f;
    [Tooltip("Temps avant mort par saignement sans stabilisation (s).")]
    [Min(1f)] public float bleedOutTime = 90f;
    [Tooltip("Temps de stabilisation par un secouriste à portée (s).")]
    [Min(0f)] public float stabilizeTime = 6f;
    [Min(0f)] public float rescueRange = 2.5f;
    [Tooltip("Une seule chute à terre par vie si vrai ; sinon chaque passage sous le seuil.")]
    public bool downedOnce = true;
    [Header("Animation (paramètres Animator)")]
    public string downedParam = "Downed";
    public string stabilizedParam = "Stabilized";
    [Header("État (lecture)")]
    public bool downed = false;
    public bool stabilized = false;
    public bool dead = false;
    public float bleedLeft = 0f;
    public float stabilizeProgress = 0f;
    private bool hasBeenDowned = false;
    private Animator animator;
    void Awake() { animator = GetComponent<Animator>(); }
    // Appelé par le système de dégâts/santé avec la santé restante %.
    // Retourne vrai si la chute à terre absorbe le coup fatal.
    public bool NotifyHealthPercent(float percent)
    {
        if (dead || downed) return downed;
        if (percent <= downedThreshold && percent > 0f) return GoDown();
        if (percent <= 0f && !(downedOnce && hasBeenDowned)) return GoDown();
        if (percent <= 0f) { dead = true; }
        return downed;
    }
    public bool GoDown()
    {
        if (dead || downed) return downed;
        if (downedOnce && hasBeenDowned) { dead = true; return false; }
        downed = true; stabilized = false; hasBeenDowned = true;
        bleedLeft = bleedOutTime; stabilizeProgress = 0f;
        PushAnimator();
        return true;
    }
    // Un secouriste à portée fait avancer la stabilisation.
    public bool AssistStabilize(GameObject rescuer, float delta)
    {
        if (!downed || stabilized || dead || rescuer == null) return stabilized;
        if (Vector3.Distance(transform.position, rescuer.transform.position) > rescueRange)
            return false;
        stabilizeProgress += delta;
        if (stabilizeProgress >= stabilizeTime)
        { stabilized = true; PushAnimator(); }
        return stabilized;
    }
    public void Recover()
    {
        downed = false; stabilized = false; stabilizeProgress = 0f; bleedLeft = 0f;
        PushAnimator();
    }
    public bool NeedsRescue() { return downed && !dead; }
    private void PushAnimator()
    {
        if (animator == null) return;
        animator.SetBool(downedParam, downed);
        animator.SetBool(stabilizedParam, stabilized);
    }
    void Update()
    {
        if (downed && !stabilized && !dead)
        {
            bleedLeft -= Time.deltaTime;
            if (bleedLeft <= 0f) { dead = true; downed = false; PushAnimator(); }
        }
    }
}
