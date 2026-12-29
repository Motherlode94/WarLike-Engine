// RTSUnitIdentity — identité d'une unité RTS (les deux factions).
//
// Script de jeu réutilisable, attaché à chaque unité (soldat, véhicule,
// hélicoptère) : identifiant, type/rôle, faction et rattachement à une
// escouade. Le rattachement extensible est squadKey, une clé texte
// unique et stable (« RDC-INF-01 », « RDC-SOU-03 », « HOSTILE-INF-02 »…)
// partagée par tous les membres d'une escouade, sans limite Alpha/Bravo ;
// squadId/squadName restent pour compatibilité avec RTSSquadManager
// (groupes Alpha–Delta existants). category est la catégorie
// d'escouade (Fusiliers, Soutien, Antichar…), role le rôle individuel
// du membre (Chef, Fusilier, Mitrailleur…), tous réglables dans
// l'Inspector et posés par la production d'escouade complète.
using UnityEngine;

public class RTSUnitIdentity : MonoBehaviour
{
    [Header("Identity")]
    public int unitId = 0;
    public string unitName = "Infantry";
    public string unitType = "Infantry";

    [Header("Faction")]
    public int factionId = 0;
    public bool playerControlled = true;

    [Header("Squad")]
    public int squadId = 0;
    public string squadName = "Alpha";
    [Tooltip("Clé unique et stable de l'escouade (ex. RDC-INF-01). Vide = aucune escouade extensible.")]
    public string squadKey = "";
    [Tooltip("Catégorie d'escouade : Fusiliers, Assaut, Soutien, Antichar, Tireur d'élite, Grenadier, Éclaireur, Véhicule, Aérien…")]
    public string category = "";
    [Tooltip("Rôle individuel du membre : Chef, Fusilier, Mitrailleur, Antichar, Tireur d'élite, Grenadier, Éclaireur, Médecin…")]
    public string role = "";

    [Header("Unit Status")]
    public bool alive = true;
    public bool canReceiveOrders = true;
    public bool canDuplicate = true;

    [Header("Population")]
    [Min(1)] public int populationCost = 1;

    public bool IsPlayerUnit()
    {
        return factionId == 0 && playerControlled;
    }

    public bool IsEnemyUnit()
    {
        return factionId == 1;
    }

    public bool IsInfantry()
    {
        return unitType == "Infantry";
    }

    public bool CanReceiveOrders()
    {
        return alive && canReceiveOrders && IsPlayerUnit();
    }

    public bool CanDuplicate()
    {
        return alive && canDuplicate
            && IsPlayerUnit() && IsInfantry();
    }

    public void SetFaction(int value)
    {
        factionId = value;
        playerControlled = value == 0;
    }

    public void AssignSquad(int id, string name)
    {
        squadId = id;
        squadName = name;
    }

    // Rattache l'unité à une escouade extensible (clé unique, nom
    // affiché, catégorie) sans toucher aux groupes Alpha–Delta.
    public void AssignSquadKey(string key, string name, string squadCategory)
    {
        squadKey = key;
        squadName = name;
        category = squadCategory;
    }

    public void SetRole(string value)
    {
        // unitType reste la famille (Infantry/Vehicle/Helicopter) :
        // le rôle individuel vit dans role, sans casser IsInfantry.
        role = value;
    }

    public void RemoveFromSquad()
    {
        squadId = -1;
        squadName = "None";
        squadKey = "";
    }

    public void SetDead()
    {
        alive = false;
        canReceiveOrders = false;
        canDuplicate = false;

        RTSUnitOrders orders =
            GetComponent<RTSUnitOrders>();

        if (orders != null)
        {
            orders.StopOrder();
            orders.SetSelected(false);
        }
    }
}
