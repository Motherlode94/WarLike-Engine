// RTSUnitMorale — moral et panique d'une unité RTS, deux factions,
// mêmes règles. Complète RTSMoraleCover (couvert/suppression) sans le
// remplacer : chocs (pertes, tirs reçus), seuils Inspector, panique
// bornée dans le temps, ralliement par un chef proche ou ordre.
// Aucune valeur de scène en dur ; l'IA/les ordres lisent IsPanicking()
// et moralePercent pour décider repli ou tenue.
using UnityEngine;
public class RTSUnitMorale : MonoBehaviour
{
    [Header("Moral")]
    [Range(0f,100f)] public float morale = 100f;
    [Tooltip("Sous ce seuil : suppression (tir dégradé côté combat).")]
    [Range(0f,100f)] public float suppressedThreshold = 35f;
    [Tooltip("Sous ce seuil : panique (repli, ordres refusés sauf ralliement).")]
    [Range(0f,100f)] public float panicThreshold = 15f;
    [Tooltip("Récupération par seconde hors choc.")]
    [Min(0f)] public float recoveryPerSecond = 3f;
    [Tooltip("Délai sans choc avant récupération (s).")]
    [Min(0f)] public float recoveryDelay = 4f;
    [Tooltip("Durée maximale de panique avant retour à la suppression (s).")]
    [Min(0f)] public float maxPanicDuration = 12f;
    [Tooltip("Bonus de moral par seconde près d'un chef d'escouade vivant.")]
    [Min(0f)] public float leaderAuraPerSecond = 2f;
    [Min(0f)] public float leaderAuraRange = 12f;
    [Tooltip("Tag cherché pour le chef (rôle Chef sur RTSUnitIdentity).")]
    public string unitTag = "RTSUnit";
    [Header("État (lecture)")]
    public bool suppressed = false;
    public bool panicking = false;
    public float moralePercent = 100f;
    private float sinceShock = 999f;
    private float panicTime = 0f;
    public void ApplyShock(float amount)
    {
        if (amount <= 0f) return;
        morale = Mathf.Clamp(morale - amount, 0f, 100f);
        sinceShock = 0f;
    }
    public void ApplyAllyDownShock(float distance)
    {
        float falloff = Mathf.Clamp(1f - distance / 40f, 0.2f, 1f);
        ApplyShock(18f * falloff);
    }
    public void Rally(float amount)
    {
        morale = Mathf.Clamp(morale + Mathf.Max(0f, amount), 0f, 100f);
        if (morale > panicThreshold) { panicking = false; panicTime = 0f; }
    }
    public bool IsPanicking() { return panicking; }
    public bool AcceptsOrders() { return !panicking; }
    public float AccuracyFactor()
    {
        if (panicking) return 0.35f;
        if (suppressed) return 0.65f;
        return 1f;
    }
    void Update()
    {
        sinceShock += Time.deltaTime;
        if (sinceShock >= recoveryDelay)
            morale = Mathf.Min(100f, morale + recoveryPerSecond * Time.deltaTime);
        if (leaderAuraPerSecond > 0f && morale < 100f)
        {
            GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
            foreach (GameObject u in units)
            {
                if (u == gameObject) continue;
                RTSUnitIdentity id = u.GetComponent<RTSUnitIdentity>();
                RTSUnitIdentity mine = GetComponent<RTSUnitIdentity>();
                if (id == null || mine == null) continue;
                if (id.factionId != mine.factionId || id.role != "Chef") continue;
                if (Vector3.Distance(transform.position, u.transform.position) <= leaderAuraRange)
                { morale = Mathf.Min(100f, morale + leaderAuraPerSecond * Time.deltaTime); break; }
            }
        }
        if (morale <= panicThreshold && !panicking) { panicking = true; panicTime = 0f; }
        if (panicking)
        {
            panicTime += Time.deltaTime;
            if (panicTime >= maxPanicDuration)
            { panicking = false; morale = Mathf.Max(morale, panicThreshold + 5f); }
        }
        suppressed = morale <= suppressedThreshold;
        moralePercent = morale;
    }
}
