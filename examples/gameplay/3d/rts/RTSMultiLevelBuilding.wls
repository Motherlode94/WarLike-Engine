// RTSMultiLevelBuilding — bâtiment multi-niveaux occupable et
// destructible (référence Hardi : bâtiment désertique, rez +
// étage + toit terrasse à murets, escalier, cour murée).
//
// À attacher à un bâtiment déjà présent dans la scène, visible et
// modifiable avant Play (aucune création au lancement). Niveaux :
// 0 = rez-de-chaussée, 1..n-2 = étages, n-1 = toit terrasse.
// Chaque niveau a des emplacements d'occupation le long de la
// façade (fenêtres / muret du toit) : l'unité entre par le point
// d'entrée, monte à son niveau et se poste à son emplacement,
// d'où elle peut tirer avec le couvert du niveau
// (CoverFactorFor, 0..1, à appliquer par le combat : dégâts
// entrants × (1 - couvert)).
// Destruction progressive par section/niveau : ApplyDamage
// entame la santé du niveau visé ; à zéro le niveau s'effondre,
// ses occupants sont éjectés au point d'entrée (dégâts d'éjection
// publiés, à appliquer via la santé de scène), et si le rez
// s'effondre tout le bâtiment s'écroule. Deux factions, mêmes
// règles : l'occupation ne dépend pas de la faction, seule la
// capacité et l'état des niveaux comptent.
using UnityEngine;

public class RTSMultiLevelBuilding : MonoBehaviour
{
    [Header("Levels (Inspector)")]
    [Range(1, 5)] public int levelCount = 3;
    [Range(1, 8)] public int slotsPerLevel = 4;
    [Min(1f)] public float levelHeight = 3f;
    [Min(2f)] public float footprintWidth = 12f;
    [Min(2f)] public float footprintDepth = 9f;
    [Min(0f)] public float windowInset = 0.6f;

    [Header("Entry / exit")]
    public float entryOffsetX = 0f;
    public float entryOffsetZ = 7f;
    [Min(0.1f)] public float moveSpeed = 3.5f;
    [Min(0.1f)] public float arrivalRadius = 0.35f;

    [Header("Cover by level (0..1)")]
    [Range(0f, 1f)] public float groundCover = 0.6f;
    [Range(0f, 1f)] public float upperCover = 0.75f;
    [Range(0f, 1f)] public float roofCover = 0.5f;

    [Header("Destruction")]
    [Min(1f)] public float maxSectionHealth = 400f;
    [Min(0f)] public float ejectDamage = 25f;
    public bool groundCollapseBringsAll = true;

    // État publié (HUD / scripts / tests).
    public int occupantCount = 0;
    public int capacity = 0;
    public int destroyedLevelCount = 0;
    public bool collapsed = false;
    public float integrityPercent = 100f;
    public int ejectedCount = 0;
    public float lastEjectDamage = 0f;
    public int rejectedEntries = 0;
    public string lastRejection = "";
    public string status = "Intact";

    private GameObject[] occupants = new GameObject[40];
    private int[] occLevel = new int[40];
    private int[] occSlot = new int[40];
    // 1 vers l'entrée, 4 entrée atteinte -> poste, 2 posté, 3 sort.
    // L'état 4 enregistre explicitement l'arrivée à l'entrée :
    // sans lui, un poste de rez-de-chaussée (y = 0) à plus de
    // 2 unités de l'entrée faisait rebasculer la cible vers
    // l'entrée indéfiniment (oscillation, jamais posté).
    private int[] occState = new int[40];
    private float[] sectionHealth = new float[5];
    private bool[] levelDestroyed = new bool[5];

    void Start()
    {
        levelCount = Mathf.Clamp(levelCount, 1, 5);
        slotsPerLevel = Mathf.Clamp(slotsPerLevel, 1, 8);
        capacity = levelCount * slotsPerLevel;
        for (int i = 0; i < 5; i++)
        {
            sectionHealth[i] = maxSectionHealth;
            levelDestroyed[i] = false;
        }
        RefreshStatus();
    }

    public Vector3 EntryPoint()
    {
        Vector3 p = transform.position;
        return new Vector3(p.x + entryOffsetX, p.y, p.z + entryOffsetZ);
    }

    public Vector3 SlotPosition(int level, int slot)
    {
        Vector3 p = transform.position;
        float span = footprintWidth - 2f;
        float x = slotsPerLevel <= 1 ? 0f
            : -span * 0.5f + span * slot / (slotsPerLevel - 1);
        float z = footprintDepth * 0.5f - windowInset;
        return new Vector3(p.x + x, p.y + level * levelHeight, p.z + z);
    }

    public bool IsLevelDestroyed(int level)
    {
        if (level < 0 || level >= levelCount) return true;
        return levelDestroyed[level];
    }

    public float SectionHealthPercent(int level)
    {
        if (level < 0 || level >= levelCount) return 0f;
        return 100f * sectionHealth[level] / maxSectionHealth;
    }

    private int FindOccupant(GameObject unit)
    {
        for (int i = 0; i < 40; i++)
            if (occupants[i] == unit && occState[i] != 0) return i;
        return -1;
    }

    public bool IsOccupiedBy(GameObject unit)
    {
        return FindOccupant(unit) >= 0;
    }

    public int LevelOf(GameObject unit)
    {
        int i = FindOccupant(unit);
        return i < 0 ? -1 : occLevel[i];
    }

    // Couvert du niveau de l'unité (0 si dehors). Le combat
    // applique dégâts × (1 - couvert).
    public float CoverFactorFor(GameObject unit)
    {
        int i = FindOccupant(unit);
        if (i < 0 || occState[i] != 2) return 0f;
        if (occLevel[i] == 0) return groundCover;
        if (occLevel[i] >= levelCount - 1) return roofCover;
        return upperCover;
    }

    // Ordre d'occupation (joueur ou IA, mêmes règles).
    public bool EnterBuilding(GameObject unit, int level)
    {
        // !unit couvre null et objet détruit (booléen implicite).
        if (!unit) return Reject("unité absente");
        if (collapsed) return Reject("bâtiment effondré");
        if (level < 0 || level >= levelCount)
            return Reject("niveau invalide");
        if (levelDestroyed[level]) return Reject("niveau détruit");
        if (FindOccupant(unit) >= 0) return Reject("déjà dedans");
        ReleaseDestroyedOccupants();
        int slot = FreeSlot(level);
        if (slot < 0) return Reject("niveau plein");
        for (int i = 0; i < 40; i++)
        {
            if (occState[i] == 0)
            {
                occupants[i] = unit;
                occLevel[i] = level;
                occSlot[i] = slot;
                occState[i] = 1;
                occupantCount++;
                RefreshStatus();
                return true;
            }
        }
        return Reject("capacité atteinte");
    }

    public bool ExitBuilding(GameObject unit)
    {
        int i = FindOccupant(unit);
        if (i < 0) return false;
        occState[i] = 3;
        return true;
    }

    private int FreeSlot(int level)
    {
        for (int s = 0; s < slotsPerLevel; s++)
        {
            bool taken = false;
            for (int i = 0; i < 40; i++)
                if (occState[i] != 0 && occLevel[i] == level
                    && occSlot[i] == s) taken = true;
            if (!taken) return s;
        }
        return -1;
    }

    // Dégâts sur une section/niveau. À zéro : effondrement du
    // niveau, éjection des occupants ; rez détruit = tout tombe
    // si groundCollapseBringsAll.
    public void ApplyDamage(float amount, int level)
    {
        if (collapsed || amount <= 0f) return;
        ReleaseDestroyedOccupants();
        if (level < 0 || level >= levelCount) level = 0;
        if (levelDestroyed[level]) return;
        sectionHealth[level] =
            Mathf.Max(0f, sectionHealth[level] - amount);
        if (sectionHealth[level] <= 0f)
        {
            DestroyLevel(level);
            if (level == 0 && groundCollapseBringsAll)
                for (int l = 1; l < levelCount; l++)
                    if (!levelDestroyed[l]) DestroyLevel(l);
        }
        RefreshStatus();
    }

    private void DestroyLevel(int level)
    {
        levelDestroyed[level] = true;
        sectionHealth[level] = 0f;
        destroyedLevelCount++;
        Vector3 entry = EntryPoint();
        for (int i = 0; i < 40; i++)
        {
            if (occState[i] != 0 && occLevel[i] == level)
            {
                if (occupants[i])
                    occupants[i].transform.position = entry;
                occupants[i] = null;
                occState[i] = 0;
                occupantCount--;
                ejectedCount++;
                lastEjectDamage = ejectDamage;
            }
        }
        if (destroyedLevelCount >= levelCount) collapsed = true;
        Hud.Alert("Bâtiment : niveau " + level + " effondré");
    }

    private bool Reject(string reason)
    {
        rejectedEntries++;
        lastRejection = reason;
        return false;
    }

    // Un occupant détruit pendant l'entrée, au poste ou pendant
    // la sortie garde sa référence GameObject : == null reste
    // faux, seul le booléen implicite Unity le détecte. Libérer
    // sa réservation avant tout accès à son transform, sinon
    // MissingReferenceException, script marqué failed et
    // poste/occupantCount bloqués pour les autres occupants.
    private void ReleaseDestroyedOccupants()
    {
        bool changed = false;
        for (int i = 0; i < 40; i++)
        {
            if (occState[i] != 0 && !occupants[i])
            {
                occupants[i] = null;
                occState[i] = 0;
                occupantCount--;
                changed = true;
            }
        }
        if (changed) RefreshStatus();
    }

    void Update()
    {
        ReleaseDestroyedOccupants();
        float dt = Time.deltaTime;
        for (int i = 0; i < 40; i++)
        {
            if (occState[i] == 0 || occState[i] == 2) continue;
            Vector3 target;
            if (occState[i] == 1 || occState[i] == 3)
                target = EntryPoint();
            else // 4 : entrée atteinte, montée au poste.
                target = SlotPosition(occLevel[i], occSlot[i]);
            Vector3 p = occupants[i].transform.position;
            Vector3 next = Vector3.MoveTowards(p, target, moveSpeed * dt);
            occupants[i].transform.position = next;
            float ddx = next.x - target.x;
            float ddy = next.y - target.y;
            float ddz = next.z - target.z;
            if (ddx * ddx + ddy * ddy + ddz * ddz
                <= arrivalRadius * arrivalRadius)
            {
                if (occState[i] == 1)
                    occState[i] = 4;
                else if (occState[i] == 4)
                    occState[i] = 2;
                else if (occState[i] == 3)
                {
                    occupants[i] = null;
                    occState[i] = 0;
                    occupantCount--;
                    RefreshStatus();
                }
            }
        }
    }

    private void RefreshStatus()
    {
        float total = 0f;
        for (int l = 0; l < levelCount; l++)
            total += sectionHealth[l];
        integrityPercent = levelCount > 0
            ? 100f * total / (levelCount * maxSectionHealth) : 0f;
        if (collapsed) status = "Effondré";
        else if (destroyedLevelCount > 0)
            status = "Endommagé (" + destroyedLevelCount
                + " niveau(x) détruit(s))";
        else if (occupantCount > 0)
            status = "Occupé (" + occupantCount + "/" + capacity + ")";
        else status = "Intact";
    }
}
