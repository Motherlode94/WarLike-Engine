// RTSBuildingGarrison — ordres de garnison pour un bâtiment
// multi-niveaux (RTSMultiLevelBuilding, #977), à attacher à la
// même entité de scène que lui (bâtiment catalogue visible et
// modifiable avant Play, aucune création au lancement).
//
// Le bâtiment sait occuper/détruire, mais rien ne donnait l'ordre
// en partie : ce pont fournit l'ordre de groupe (les unités de la
// faction les plus proches entrent, étage puis toit puis rez),
// la sortie de tous les occupants, le couvert à appliquer par le
// combat (DamageMultiplierFor = 1 - couvert du niveau) et le
// routage des dégâts de section avec éjection publiée.
// Deux factions, mêmes règles : factionId choisit seulement
// quelles unités l'ordre de groupe ramasse ; l'entrée manuelle
// (OrderUnitIn) reste sans condition de faction, comme le
// bâtiment lui-même.
using UnityEngine;

public class RTSBuildingGarrison : MonoBehaviour
{
    [Header("Garnison (Inspector)")]
    [Tooltip("Faction ramassée par l'ordre de groupe (0 joueur, 1 ennemi).")]
    public int factionId = 0;
    public string unitTag = "RTSUnit";
    [Tooltip("Rayon de ramassage de l'ordre de groupe (m).")]
    [Min(1f)] public float searchRadius = 35f;
    [Tooltip("Unités demandées par le signal d'entrée.")]
    [Min(1)] public int garrisonCount = 6;

    [Header("Interface Canvas")]
    public string enterSignal = "";
    public string exitSignal = "";
    public string statusKey = "";

    [Header("État (lecture, miroir du bâtiment)")]
    public int occupants = 0;
    public int capacity = 0;
    public float integrityPercent = 100f;
    public bool collapsed = false;
    public int orderedIn = 0;
    public int orderedOut = 0;
    public int rejectedOrders = 0;
    public int lastEjected = 0;
    public string status = "Sans bâtiment";
    public string lastMessage = "";

    private RTSMultiLevelBuilding building;

    void Start()
    {
        building = GetComponent<RTSMultiLevelBuilding>();
        if (enterSignal != "")
            Events.On(enterSignal, "OnEnterSignal");
        if (exitSignal != "")
            Events.On(exitSignal, "OnExitSignal");
        Refresh();
    }

    public void OnEnterSignal() { GarrisonNearest(garrisonCount); }
    public void OnExitSignal() { ExitAll(); }

    public bool HasBuilding() { return building != null; }

    // Ordre manuel, sans condition de faction (joueur ou IA).
    public bool OrderUnitIn(GameObject unit, int level)
    {
        if (building == null) return Reject("bâtiment absent");
        if (!building.EnterBuilding(unit, level))
            return Reject(building.lastRejection);
        orderedIn++;
        lastMessage = "Entrée niveau " + level;
        Refresh();
        return true;
    }

    public bool OrderUnitOut(GameObject unit)
    {
        if (building == null) return Reject("bâtiment absent");
        if (!building.ExitBuilding(unit))
            return Reject("unité pas dedans");
        orderedOut++;
        Refresh();
        return true;
    }

    // Ordre de groupe : les count unités vivantes de la faction
    // les plus proches, dans le rayon, entrent aux meilleurs
    // postes libres (étage, toit, rez, puis les autres niveaux).
    // Retourne le nombre d'entrées acceptées.
    public int GarrisonNearest(int count)
    {
        if (building == null)
        {
            Reject("bâtiment absent");
            return 0;
        }
        int accepted = 0;
        for (int n = 0; n < count; n++)
        {
            GameObject unit = NearestFreeUnit();
            if (unit == null) break;
            if (EnterBestLevel(unit)) accepted++;
            else break;
        }
        orderedIn += accepted;
        lastMessage = accepted + " unité(s) en garnison";
        Refresh();
        return accepted;
    }

    // Sort tous les occupants, quelle que soit la façon dont ils
    // sont entrés (balayage des unités, IsOccupiedBy).
    public int ExitAll()
    {
        if (building == null)
        {
            Reject("bâtiment absent");
            return 0;
        }
        int exited = 0;
        GameObject[] units =
            GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            if (building.IsOccupiedBy(unit)
                && building.ExitBuilding(unit))
                exited++;
        }
        orderedOut += exited;
        lastMessage = exited + " unité(s) sortie(s)";
        Refresh();
        return exited;
    }

    // Couvert du poste de l'unité (0 dehors), pour le HUD.
    public float CoverFor(GameObject unit)
    {
        if (building == null) return 0f;
        return building.CoverFactorFor(unit);
    }

    // Multiplicateur de dégâts entrants à appliquer par le
    // combat : 1 dehors, 1 - couvert au poste.
    public float DamageMultiplierFor(GameObject unit)
    {
        return 1f - CoverFor(unit);
    }

    // Dégâts sur une section/niveau ; publie le nombre d'occupants
    // éjectés par cet appel (dégâts d'éjection : building
    // .lastEjectDamage, à appliquer via la santé de scène).
    public int ApplyDamage(float amount, int level)
    {
        if (building == null)
        {
            Reject("bâtiment absent");
            return 0;
        }
        int before = building.ejectedCount;
        building.ApplyDamage(amount, level);
        lastEjected = building.ejectedCount - before;
        if (lastEjected > 0)
            lastMessage = "Niveau " + level + " effondré, "
                + lastEjected + " éjecté(s)";
        Refresh();
        return lastEjected;
    }

    private bool EnterBestLevel(GameObject unit)
    {
        int levels = building.levelCount;
        // Étage le plus haut sous le toit, toit, rez, puis le
        // reste du haut vers le bas. Doublons sans effet :
        // EnterBuilding refuse un niveau plein, on essaie le
        // suivant ; une unité déjà dedans est exclue en amont.
        int[] order = new int[5];
        order[0] = levels - 2;
        order[1] = levels - 1;
        order[2] = 0;
        order[3] = levels - 3;
        order[4] = 1;
        for (int i = 0; i < 5; i++)
        {
            int level = order[i];
            if (level < 0 || level >= levels) continue;
            if (building.EnterBuilding(unit, level))
                return true;
            if (building.collapsed) return false;
        }
        return false;
    }

    private GameObject NearestFreeUnit()
    {
        GameObject best = null;
        float bestDist = searchRadius * searchRadius;
        Vector3 p = transform.position;
        GameObject[] units =
            GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            if (unit == gameObject) continue;
            if (building.IsOccupiedBy(unit)) continue;
            RTSUnitIdentity identity =
                unit.GetComponent<RTSUnitIdentity>();
            if (identity == null) continue;
            if (identity.factionId != factionId) continue;
            if (!identity.alive) continue;
            Vector3 q = unit.transform.position;
            float dx = q.x - p.x;
            float dz = q.z - p.z;
            float dist = dx * dx + dz * dz;
            if (dist <= bestDist)
            {
                bestDist = dist;
                best = unit;
            }
        }
        return best;
    }

    private bool Reject(string why)
    {
        rejectedOrders++;
        lastMessage = why;
        Refresh();
        return false;
    }

    void Update() { Refresh(); }

    private void Refresh()
    {
        if (building == null)
        {
            status = "Sans bâtiment";
            occupants = 0;
            capacity = 0;
            return;
        }
        occupants = building.occupantCount;
        capacity = building.capacity;
        integrityPercent = building.integrityPercent;
        collapsed = building.collapsed;
        status = building.status;
        if (statusKey != "") Set(statusKey, status);
    }
}
