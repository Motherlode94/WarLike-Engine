// RTSTacticalHudController — alimente le HUD tactique Canvas déjà
// présent dans la scène (décision Hardi : le HUD vit dans la scène,
// visible et modifiable avant Play, éditable dans l'Inspector ; les
// scripts ne font que mettre à jour les informations, jamais créer
// le HUD au Play).
//
// Direction HUD allégé (Best/Hardi) : LE JEU D'ABORD, LE HUD
// ENSUITE. Permanent : ressources compactes, objectif court,
// mini-carte discrète, glyphes d'escouades. Contextuel : le panneau
// unité et les ordres n'apparaissent qu'avec une sélection ; sans
// sélection ils sont absents (pas de « Munitions : 0 », pas de
// portrait permanent). Les alertes passent par la file du moteur
// (Hud.Alert : bornée, dédupliquée, expiration automatique).
//
// Script de jeu réutilisable (WL-ENGINE-001). À attacher au Canvas
// HUD de la scène, à côté de RTSGroupOrders. Tous les réglages sont
// des champs publics Inspector ; aucune valeur propre à une scène.
using UnityEngine;

public class RTSTacticalHudController : MonoBehaviour
{
    [Header("HUD")]
    [Tooltip("Variable globale lue par la liaison Sélection du HUD.")]
    public string selectionKey = "selectedId";
    [Tooltip("Variable globale lue par l'affichage des munitions du HUD.")]
    public string ammoKey = "ammo";
    [Tooltip("Variable globale des ressources compactes (coin d'écran).")]
    public string resourcesKey = "hudResources";

    [Header("Panneaux contextuels (scène)")]
    [Tooltip("Panneau unité/escouade sélectionnée, masqué sans sélection.")]
    public GameObject unitPanel;
    [Tooltip("Panneau ordres contextuels, masqué sans sélection.")]
    public GameObject commandPanel;
    [Tooltip("Panneau ordres détaillés (posture/formation), optionnel.")]
    public GameObject ordersPanel;

    [Header("Unités")]
    [Tooltip("Tag des unités cherchées pour la sélection.")]
    public string unitTag = "RTSUnit";
    [Tooltip("Manager d'ordres de groupe (optionnel : sans lui, Avancer/Repli/Tenir sont sans effet).")]
    public RTSGroupOrders groupOrders;
    [Tooltip("Économie pour les ressources compactes (optionnel).")]
    public RTSGameManager gameManager;

    [Header("Ordres")]
    [Tooltip("Distance (m) des ordres Avancer et Repli le long de l'axe avant de la sélection.")]
    [Min(1f)] public float orderDistance = 12f;

    [Header("État (lecture)")]
    public int selectedCount = 0;
    public bool contextualVisible = false;

    void Start()
    {
        Events.On("hud:order:advance", "OnAdvance");
        Events.On("hud:order:hold", "OnHold");
        Events.On("hud:order:fallback", "OnFallback");
        Publish();
    }

    void Update()
    {
        Publish();
    }

    // Publie sélection, munitions et ressources, et ne montre les
    // panneaux contextuels qu'avec une sélection vivante.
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
            if (health != null && !health.IsAlive())
                continue;
            selectedCount++;
            if (first == null)
                first = unit;
        }
        contextualVisible = first != null;
        if (unitPanel != null)
            unitPanel.SetActive(contextualVisible);
        if (commandPanel != null)
            commandPanel.SetActive(contextualVisible);
        if (ordersPanel != null)
            ordersPanel.SetActive(contextualVisible);
        if (gameManager != null)
            Set(resourcesKey, gameManager.credits + " cr. · "
                + gameManager.supplies + " mun.");
        if (first == null)
        {
            Set(selectionKey, 0);
            Set(ammoKey, 0);
            return;
        }
        Set(selectionKey, first.id);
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
