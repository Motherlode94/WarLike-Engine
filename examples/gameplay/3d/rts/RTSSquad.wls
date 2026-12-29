// RTSSquad — modèle d'escouade RTS réutilisable, deux factions.
// Ancre portant clé unique (squadKey), nom, catégorie, bâtiment
// producteur (Caserne/Usine/Héliport/Centre médical/Dépôt
// logistique/Quartier général), faction et effectif cible Inspector.
// Membres individuels animés/sélectionnables rattachés par
// RTSUnitIdentity.squadKey ; agrégation vivants/santé/munitions et
// sélection d'escouade entière. Modèle productible : ancre désactivée
// + composition memberModel1..6/memberRole1..6 (modèles désactivés
// Realistic Assets, armes Tactical Weapons), copiée et numérotée par
// RTSBuildingProduction. Carte HUD : cardSlot >= 0 publie
// squadCard<slot>Label/Health pour le pool Canvas en scène.
// Détail : docs/rts-armee-extensible.md.
using UnityEngine;

public class RTSSquad : MonoBehaviour
{
    [Header("Escouade")]
    [Tooltip("Clé unique et stable, ex. RDC-INF-01. Les membres portent la même clé sur RTSUnitIdentity.")]
    public string squadKey = "";
    [Tooltip("Nom affiché sur la carte HUD, ex. RDC-INF-01 · Alpha.")]
    public string displayName = "";
    [Tooltip("Catégorie : Fusiliers, Assaut, Soutien, Antichar, Tireur d'élite, Grenadier, Éclaireur, Véhicule, Aérien, Médical, Logistique…")]
    public string category = "Fusiliers";
    [Tooltip("Bâtiment producteur : Caserne, Usine, Héliport, Centre médical, Dépôt logistique, Quartier général.")]
    public string buildingType = "Caserne";
    [Tooltip("Faction des membres (0 joueur, 1 ennemi). Mêmes systèmes des deux côtés.")]
    public int factionId = 0;
    [Tooltip("Effectif cible de l'escouade (5-6 pour l'infanterie).")]
    [Min(1)] public int targetSize = 6;
    [Tooltip("Tag des unités cherchées pour l'agrégation.")]
    public string unitTag = "RTSUnit";

    [Header("Composition (modèle productible)")]
    [Tooltip("Modèles de membres désactivés dans la scène, copiés à la production. Vide = escouade déjà placée.")]
    public GameObject memberModel1;
    public GameObject memberModel2;
    public GameObject memberModel3;
    public GameObject memberModel4;
    public GameObject memberModel5;
    public GameObject memberModel6;
    [Tooltip("Rôles individuels, dans le même ordre que les modèles.")]
    public string memberRole1 = "Chef";
    public string memberRole2 = "Fusilier";
    public string memberRole3 = "Fusilier";
    public string memberRole4 = "Fusilier";
    public string memberRole5 = "Fusilier";
    public string memberRole6 = "Fusilier";

    [Header("Carte HUD")]
    [Tooltip("Emplacement dans le pool de cartes Canvas (-1 = pas de carte). Alloué par RTSSquadCards à la production.")]
    public int cardSlot = -1;
    [Tooltip("Période de rafraîchissement de l'agrégation (s).")]
    [Min(0.05f)] public float refreshInterval = 0.5f;

    [Header("État (lecture)")]
    public int memberCount = 0;
    public int aliveCount = 0;
    public float averageHealthPercent = 100f;
    public int totalAmmo = 0;
    public int selectedCount = 0;
    public bool isSelected = false;
    public string cardLabel = "";
    public string glyphLabel = "";

    private float refreshTimer = 0f;

    void Start()
    {
        Refresh();
    }

    void Update()
    {
        refreshTimer += Time.deltaTime;
        if (refreshTimer < refreshInterval)
            return;
        refreshTimer = 0f;
        Refresh();
    }

    // Modèle du membre i (1..6), null hors composition.
    public GameObject MemberModel(int index)
    {
        if (index == 1) return memberModel1;
        if (index == 2) return memberModel2;
        if (index == 3) return memberModel3;
        if (index == 4) return memberModel4;
        if (index == 5) return memberModel5;
        if (index == 6) return memberModel6;
        return null;
    }

    public string MemberRole(int index)
    {
        if (index == 1) return memberRole1;
        if (index == 2) return memberRole2;
        if (index == 3) return memberRole3;
        if (index == 4) return memberRole4;
        if (index == 5) return memberRole5;
        if (index == 6) return memberRole6;
        return "";
    }

    private bool IsMember(RTSUnitIdentity identity)
    {
        return identity != null && squadKey != ""
            && identity.squadKey == squadKey
            && identity.factionId == factionId;
    }

    // Agrège l'état des membres vivants et publie la carte HUD.
    // Les modèles désactivés ne sont pas retournés par
    // FindGameObjectsWithTag (actifs en hiérarchie uniquement).
    public void Refresh()
    {
        memberCount = 0;
        aliveCount = 0;
        totalAmmo = 0;
        selectedCount = 0;
        float healthSum = 0f;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitIdentity identity = unit.GetComponent<RTSUnitIdentity>();
            if (!IsMember(identity))
                continue;
            memberCount++;
            RTSUnitHealth health = unit.GetComponent<RTSUnitHealth>();
            bool alive = identity.alive
                && (health == null || health.IsAlive());
            if (!alive)
                continue;
            aliveCount++;
            healthSum += health != null ? health.GetHealthPercent() : 100f;
            RTSUnitAmmo ammo = unit.GetComponent<RTSUnitAmmo>();
            if (ammo != null)
                totalAmmo += ammo.rounds;
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders != null && orders.selected)
                selectedCount++;
        }
        averageHealthPercent = aliveCount > 0
            ? healthSum / aliveCount : 0f;
        isSelected = aliveCount > 0 && selectedCount == aliveCount;
        string label = displayName != "" ? displayName : squadKey;
        cardLabel = label + " · " + category + " · "
            + aliveCount + "/" + targetSize;
        // Glyphe HUD allégé : numéro, effectif, marque de sélection.
        glyphLabel = (isSelected ? "▶ " : "") + (cardSlot + 1)
            + " · " + aliveCount + "/" + targetSize;
        if (cardSlot >= 0)
        {
            Set("squadCard" + cardSlot + "Label", cardLabel);
            Set("squadCard" + cardSlot + "Glyph", glyphLabel);
            Set("squadCard" + cardSlot + "Health", averageHealthPercent);
        }
    }

    // Sélectionne l'escouade entière (membres vivants du joueur),
    // désélectionne le reste : le clic carte. La sélection
    // individuelle au clic sur un soldat reste possible ensuite.
    public void SelectSquad()
    {
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders == null)
                continue;
            RTSUnitIdentity identity = unit.GetComponent<RTSUnitIdentity>();
            bool member = IsMember(identity) && identity.CanReceiveOrders();
            orders.SetSelected(member);
        }
        Refresh();
    }

    public void DeselectSquad()
    {
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            RTSUnitIdentity identity = unit.GetComponent<RTSUnitIdentity>();
            if (!IsMember(identity))
                continue;
            RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
            if (orders != null)
                orders.SetSelected(false);
        }
        Refresh();
    }
}
