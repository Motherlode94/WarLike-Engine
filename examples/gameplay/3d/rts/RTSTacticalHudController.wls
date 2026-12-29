// RTSTacticalHudController — le script projet qui crée et alimente le HUD
// tactique Canvas (choix Hardi : pas de bouton éditeur, c'est le projet
// Iron Defiance qui crée son HUD en Play).
//
// Script de jeu réutilisable (WL-ENGINE-001 : le gameplay vit dans les
// scripts du projet, pas dans le moteur). À attacher à un manager de la
// scène, à côté de RTSGroupOrders. Au Start, il demande le preset HUD au
// moteur (Hud.CreateTactical, idempotent : aucun doublon à chaque Play),
// puis à chaque image il publie la sélection et les munitions dans les
// variables que le HUD relit (selectedId / ammo par défaut). Les boutons
// d'ordres du HUD émettent les signaux hud:order:* écoutés ici :
// Avancer / Repli déplacent la sélection le long de son axe avant,
// Tenir l'arrête. Les alertes passent par la file du moteur (Hud.Alert :
// bornée, dédupliquée, expiration automatique).
//
// Tous les réglages sont des champs publics modifiables dans l'Inspector ;
// aucune valeur n'est propre à une scène.
using UnityEngine;

public class RTSTacticalHudController : MonoBehaviour
{
    [Header("HUD")]
    [Tooltip("Nom du Canvas HUD créé en Play (réutilisé s'il existe déjà).")]
    public string hudName = "HUD Canvas";
    [Tooltip("Afficher la mini-carte du preset.")]
    public bool minimap = false;
    [Tooltip("Variable globale lue par la liaison Sélection du HUD.")]
    public string selectionKey = "selectedId";
    [Tooltip("Variable globale lue par l'affichage des munitions du HUD.")]
    public string ammoKey = "ammo";

    [Header("Unités")]
    [Tooltip("Tag des unités cherchées pour la sélection.")]
    public string unitTag = "RTSUnit";
    [Tooltip("Manager d'ordres de groupe (optionnel : sans lui, Avancer/Repli/Tenir sont sans effet).")]
    public RTSGroupOrders groupOrders;

    [Header("Ordres")]
    [Tooltip("Distance (m) des ordres Avancer et Repli le long de l'axe avant de la sélection.")]
    [Min(1f)] public float orderDistance = 12f;

    [Header("État (lecture)")]
    public int hudCanvasId = 0;
    public int selectedCount = 0;

    void Start()
    {
        hudCanvasId = Hud.CreateTactical(hudName, minimap);
        Events.On("hud:order:advance", "OnAdvance");
        Events.On("hud:order:hold", "OnHold");
        Events.On("hud:order:fallback", "OnFallback");
        Publish();
    }

    void Update()
    {
        Publish();
    }

    // Publie la première unité sélectionnée vivante et ses munitions.
    // Sans sélection, selectedId vaut 0 : le HUD affiche « Aucune
    // sélection » et des barres vides, jamais une valeur périmée.
    private void Publish()
    {
        GameObject first = null;
        selectedCount = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null || !orders.selected)
                continue;
            RTSUnitHealth health = unit.GetComponent<RTSUnitHealth>();
            if (health != null && health.defeated)
                continue;
            selectedCount++;
            if (first == null)
                first = unit;
        }
        if (first == null)
        {
            Set(selectionKey, 0);
            Set(ammoKey, 0);
            return;
        }
        Set(selectionKey, first.gameObject.id);
        RTSUnitAmmo ammo = first.GetComponent<RTSUnitAmmo>();
        Set(ammoKey, ammo != null ? ammo.rounds : 0);
    }

    private GameObject FirstSelected()
    {
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders != null && orders.selected)
                return unit;
        }
        return null;
    }

    private void MoveSelection(float sign)
    {
        if (groupOrders == null)
            return;
        GameObject first = FirstSelected();
        if (first == null)
        {
            Hud.Alert("Aucune unité sélectionnée");
            return;
        }
        Vector3 forward = first.transform.forward;
        forward.y = 0f;
        if (forward.magnitude < 0.01f)
            forward = Vector3.forward;
        Vector3 center = first.transform.position + forward.normalized * (sign * orderDistance);
        groupOrders.MoveSelected(center);
    }

    public void OnAdvance()
    {
        MoveSelection(1f);
        Hud.Alert("Ordre : avancer");
    }

    public void OnHold()
    {
        if (groupOrders != null)
            groupOrders.StopSelected();
        Hud.Alert("Ordre : tenir la position");
    }

    public void OnFallback()
    {
        MoveSelection(-1f);
        Hud.Alert("Ordre : repli");
    }
}
