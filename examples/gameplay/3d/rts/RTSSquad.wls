// RTSSquad — modèle d'escouade RTS réutilisable, deux factions.
//
// Une escouade est définie par une entité « ancre » portant ce
// composant : clé unique et stable (squadKey, ex. RDC-INF-01,
// RDC-SOU-03, HOSTILE-INF-02), nom affiché, catégorie, faction,
// bâtiment producteur et effectif cible, tous réglables dans
// l'Inspector. Les membres sont des unités individuelles animées et
// sélectionnables une à une (RTSUnitIdentity.squadKey == squadKey) ;
// ce composant agrège leur état (vivants, santé moyenne, munitions
// quand RTSUnitAmmo est présent, sélection) et sélectionne
// l'escouade entière d'un clic de carte HUD. Aucune limite
// Alpha/Bravo : autant d'ancres que d'escouades, plusieurs centaines
// d'unités au total (voir docs/rts-armee-extensible.md, paliers
// 50/100/150/200/300).
//
// Deux usages, même composant :
//  - escouade en scène : ancre active, membres déjà placés (Alpha,
//    Bravo, camp RDC de CENDRE_01) ;
//  - modèle d'escouade productible : ancre désactivée dans la scène
//    (comme un prefab), composition memberModel1..6/memberRole1..6
//    pointant sur des modèles de soldats désactivés (Realistic
//    Assets, armes Tactical Weapons sur Socket_Weapon).
//    RTSBuildingProduction copie l'ancre, numérote la clé, produit
//    chaque membre et le rattache à la nouvelle escouade.
//
// Catégories et bâtiments extensibles (mêmes systèmes, deux
// factions) : Caserne = escouades d'infanterie, Usine =
// véhicules/blindés, Héliport = unités aériennes, Centre médical =
// soins/renforts, Dépôt logistique = ravitaillement, Quartier
// général = ressources/améliorations. Cette tranche branche
// l'infanterie complète ; les autres bâtiments gardent leur
// production unitaire et peuvent porter ce modèle (effectif 1..6)
// sans changement de script.
//
// Carte HUD : si cardSlot >= 0, l'état est publié dans les variables
// globales squadCard<slot>Label / squadCard<slot>Health lues par la
// carte Canvas présente dans la scène (pool configurable, aucune
// création de HUD au Play). Le clic passe par RTSSquadCards.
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
        if (cardSlot >= 0)
        {
            Set("squadCard" + cardSlot + "Label", cardLabel);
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
