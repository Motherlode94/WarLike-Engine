// RTSVehicleType — type de véhicule / aéronef RTS, deux factions,
// mêmes règles. À attacher à un modèle déjà présent dans la scène
// (catalogue WarLike Military Vehicles / expansion : pièces
// indépendantes, sockets, LOD, clips mécaniques), visible et
// modifiable avant Play. Ce script ne crée rien : il décrit le type
// (catégorie, bâtiment de production, coût, temps, capacité,
// armement) pour l'usine, l'héliport, le HUD et l'IA, qui lisent
// les mêmes champs des deux côtés.
//
// ApplyPreset(typeId) remplit les champs depuis le roster ci-dessous
// (identifiants catalogue réels) ; tout reste ensuite réglable dans
// l'Inspector. Le déplacement reste aux contrôleurs existants :
// RTSVehicleController (sol), RTSHelicopterController (transport),
// RTSAircraftController (attaque / éclaireur / tiltrotor / avion).
using UnityEngine;
public class RTSVehicleType : MonoBehaviour
{
    [Header("Type (Inspector)")]
    public string typeId = "light-tactical-vehicle";
    public string displayName = "Véhicule tactique léger";
    public string modelId = "warlike-vehicle-light-tactical-vehicle";
    [Tooltip("ground, armor, support, rotary, tiltrotor, fixed-wing")]
    public string category = "ground";
    [Tooltip("factory, heliport, airfield")]
    public string buildingType = "factory";
    public int factionId = 0;

    [Header("Production")]
    [Min(0)] public int creditCost = 300;
    [Min(0)] public int ammoCost = 20;
    [Min(0.1f)] public float buildSeconds = 12f;
    [Min(0)] public int capacity = 4;

    [Header("Performances")]
    [Min(0f)] public float moveSpeed = 14f;
    [Min(0f)] public float armor = 20f;
    [Min(0f)] public float maxHealth = 200f;
    [Min(0f)] public float weaponRange = 0f;
    [Min(0f)] public float weaponDamage = 0f;
    [Min(0f)] public float detectionRange = 40f;

    public bool IsAircraft()
    {
        return category == "rotary" || category == "tiltrotor"
            || category == "fixed-wing";
    }
    public bool IsArmored() { return category == "armor"; }
    public bool ProducedAt(string building)
    { return buildingType == building; }

    private void SetA(string name, string model, string cat,
        string building, int credits, int ammo, float seconds,
        int seats)
    {
        displayName = name; modelId = model; category = cat;
        buildingType = building; creditCost = credits;
        ammoCost = ammo; buildSeconds = seconds; capacity = seats;
    }
    private void SetB(float speed, float arm, float health,
        float range, float damage, float detection)
    {
        moveSpeed = speed; armor = arm; maxHealth = health;
        weaponRange = range; weaponDamage = damage;
        detectionRange = detection;
    }

    // Roster : modèles catalogue existants uniquement, aucun GLB
    // nouveau. Retourne false si le type est inconnu (champs inchangés).
    public bool ApplyPreset(string id)
    {
        typeId = id;
        // --- Sol léger / logistique (usine) ---
        if (id == "light-tactical-vehicle") { SetA("Véhicule tactique léger","warlike-vehicle-light-tactical-vehicle","ground","factory",300,20,12f,4); SetB(14f,20f,200f,0f,0f,40f); return true; }
        if (id == "mrap") { SetA("MRAP","warlike-vehicle-mrap","ground","factory",450,30,16f,6); SetB(12f,45f,350f,26f,8f,42f); return true; }
        if (id == "transport-truck") { SetA("Camion de transport","warlike-vehicle-transport-truck","support","factory",350,10,14f,10); SetB(11f,15f,250f,0f,0f,36f); return true; }
        if (id == "supply-truck") { SetA("Camion de ravitaillement","warlike-vehicle-supply-truck","support","factory",400,10,16f,2); SetB(10f,18f,280f,0f,0f,36f); return true; }
        if (id == "military-ambulance") { SetA("Ambulance militaire","warlike-vehicle-military-ambulance","support","factory",380,10,15f,4); SetB(12f,15f,240f,0f,0f,36f); return true; }
        if (id == "radar-truck") { SetA("Camion radar","warlike-military-expansion-radar-truck","support","factory",600,20,20f,2); SetB(10f,20f,300f,0f,0f,90f); return true; }
        // --- Blindés (usine) ---
        if (id == "apc-wheeled") { SetA("Transport de troupes à roues","warlike-vehicle-apc-wheeled","armor","factory",650,40,20f,8); SetB(13f,55f,500f,28f,10f,44f); return true; }
        if (id == "ifv-wheeled") { SetA("VCI à roues","warlike-vehicle-ifv-wheeled","armor","factory",850,60,26f,6); SetB(13f,65f,620f,34f,16f,48f); return true; }
        if (id == "ifv-tracked") { SetA("VCI chenillé","warlike-vehicle-ifv-tracked","armor","factory",900,60,28f,6); SetB(11f,75f,680f,34f,16f,48f); return true; }
        if (id == "light-tank") { SetA("Char léger","warlike-vehicle-light-tank","armor","factory",950,70,30f,0); SetB(12f,80f,750f,40f,30f,50f); return true; }
        if (id == "main-battle-tank") { SetA("Char de combat principal","warlike-vehicle-main-battle-tank","armor","factory",1400,100,42f,0); SetB(11f,120f,1100f,46f,45f,52f); return true; }
        if (id == "recon-armor") { SetA("Blindé de reconnaissance","warlike-vehicle-recon-armor","armor","factory",600,30,18f,2); SetB(15f,40f,380f,28f,8f,75f); return true; }
        if (id == "engineer-armor") { SetA("Blindé du génie","warlike-vehicle-engineer-armor","support","factory",800,40,28f,2); SetB(9f,90f,800f,0f,0f,40f); return true; }
        if (id == "air-defence-launcher") { SetA("Lanceur antiaérien","warlike-military-expansion-air-defence-launcher","support","factory",1000,80,32f,2); SetB(10f,35f,450f,70f,35f,85f); return true; }
        if (id == "tracked-rocket-launcher") { SetA("Lance-roquettes chenillé","warlike-military-expansion-tracked-rocket-launcher","support","factory",1100,90,36f,2); SetB(9f,40f,500f,80f,40f,60f); return true; }
        // --- Aéronefs (héliport / aérodrome) ---
        if (id == "transport-helicopter") { SetA("Hélicoptère de transport","warlike-aircraft-transport-helicopter","rotary","heliport",500,30,18f,8); SetB(22f,30f,450f,0f,0f,55f); return true; }
        if (id == "scout-helicopter") { SetA("Hélicoptère éclaireur","warlike-military-expansion-scout-helicopter","rotary","heliport",650,40,20f,2); SetB(26f,25f,380f,30f,10f,85f); return true; }
        if (id == "attack-helicopter") { SetA("Hélicoptère d'attaque","warlike-aircraft-attack-helicopter","rotary","heliport",1200,90,36f,0); SetB(24f,55f,650f,48f,32f,65f); return true; }
        if (id == "tiltrotor-transport") { SetA("Convertible de transport","warlike-military-expansion-tiltrotor-transport","tiltrotor","heliport",1100,60,34f,12); SetB(34f,40f,700f,0f,0f,60f); return true; }
        if (id == "fighter-jet") { SetA("Chasseur","warlike-aircraft-fighter-jet","fixed-wing","airfield",1600,120,45f,0); SetB(60f,30f,500f,70f,40f,90f); return true; }
        return false;
    }

    void Start() { ApplyPreset(typeId); }
}
