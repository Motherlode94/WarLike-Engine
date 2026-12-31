// RTSUnitStamina — endurance et fatigue, deux factions, mêmes règles.
// Sprint, portage et combat drainent ; repos et marche récupèrent.
// Le déplacement lit SpeedFactor(), le tir AccuracyFactor() ; aucun
// couplage scène, tout est Inspector.
using UnityEngine;
public class RTSUnitStamina : MonoBehaviour
{
    [Header("Endurance")]
    [Min(1f)] public float maxStamina = 100f;
    public float stamina = 100f;
    [Min(0f)] public float sprintDrainPerSecond = 9f;
    [Min(0f)] public float carryDrainPerSecond = 6f;
    [Min(0f)] public float combatDrainPerSecond = 2f;
    [Min(0f)] public float recoveryPerSecond = 7f;
    [Tooltip("Délai sans effort avant récupération (s).")]
    [Min(0f)] public float recoveryDelay = 2.5f;
    [Tooltip("Sous ce seuil : épuisé, sprint refusé jusqu'au seuil de reprise.")]
    [Range(0f,100f)] public float exhaustedThreshold = 10f;
    [Range(0f,100f)] public float resumeThreshold = 30f;
    [Header("État (lecture)")]
    public bool exhausted = false;
    public float staminaPercent = 100f;
    private bool sprinting = false;
    private bool carrying = false;
    private bool inCombat = false;
    private float sinceEffort = 999f;
    public void SetSprinting(bool value) { sprinting = value && !exhausted; }
    public void SetCarrying(bool value) { carrying = value; }
    public void SetInCombat(bool value) { inCombat = value; }
    public bool CanSprint() { return !exhausted && stamina > 0f; }
    public float SpeedFactor()
    {
        if (exhausted) return 0.55f;
        return 0.75f + 0.25f * (stamina / maxStamina);
    }
    public float AccuracyFactor()
    {
        if (exhausted) return 0.7f;
        return 0.85f + 0.15f * (stamina / maxStamina);
    }
    public void Rest(float amount)
    { stamina = Mathf.Clamp(stamina + Mathf.Max(0f, amount), 0f, maxStamina); }
    void Update()
    {
        float drain = 0f;
        if (sprinting && CanSprint()) drain += sprintDrainPerSecond;
        if (carrying) drain += carryDrainPerSecond;
        if (inCombat) drain += combatDrainPerSecond;
        if (drain > 0f) { stamina = Mathf.Max(0f, stamina - drain * Time.deltaTime); sinceEffort = 0f; }
        else
        {
            sinceEffort += Time.deltaTime;
            if (sinceEffort >= recoveryDelay)
                stamina = Mathf.Min(maxStamina, stamina + recoveryPerSecond * Time.deltaTime);
        }
        if (!exhausted && stamina <= exhaustedThreshold) { exhausted = true; sprinting = false; }
        if (exhausted && stamina >= resumeThreshold) exhausted = false;
        staminaPercent = 100f * stamina / maxStamina;
    }
}
