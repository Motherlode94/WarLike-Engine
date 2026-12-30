// RTSSquadManager — cerveau d'escouade, deux factions, mêmes règles.
// Reçoit les 7 ordres, calcule ancre + slots (coin/ligne), répartit
// les cibles selon la matrice des spécialités, surveille moral
// global, succession du chef, reddition et civils escortés en boucle
// légère (0,25 s). Réutilise RTSSquad (identité), RTSUnitOrders,
// RTSUnitCombat, RTSUnitMorale/Stamina/Specialty sans les dupliquer.
using UnityEngine;
using UnityEngine.AI;
public class RTSSquadManager : MonoBehaviour
{
    [Header("Escouade")]
    public string squadKey = "";
    public int factionId = 0;
    public string unitTag = "RTSUnit";
    public string civilianTag = "Civilian";
    [Header("Formation")]
    [Tooltip("0 = coin (wedge) en déplacement, 1 = ligne en défense.")]
    [Range(0,1)] public int formation = 0;
    [Min(0.5f)] public float spacing = 2.5f;
    [Header("Boucle de commandement")]
    [Min(0.05f)] public float thinkInterval = 0.25f;
    [Min(0f)] public float leaderDownMoraleShock = 15f;
    [Range(0f,1f)] public float surrenderDownFraction = 0.6f;
    [Min(1f)] public float surrenderEnemyRange = 15f;
    [Header("Cibles")]
    [Min(1f)] public float targetScanRange = 60f;
    [Header("État (lecture)")]
    public int currentOrder = 0;
    public string orderName = "Aucun";
    public int memberCount = 0;
    public int aliveCount = 0;
    public float squadMoralePercent = 100f;
    public float anchorSpeed = 0f;
    public string leaderName = "";
    public int leaderSuccessions = 0;
    public bool surrendered = false;
    public int escortedCivilians = 0;
    public int targetsAssigned = 0;
    private float thinkTimer = 0f;
    private Vector3 anchor;
    private bool hasAnchor = false;
    private string lastLeaderName = "";
    // Ordres : 1 Move, 2 Sprint, 3 AttackMove, 4 HoldPosition,
    // 5 SuppressArea, 6 SpecialAbility, 7 RescueAndEscort, 8 Board.
    private bool IsMember(GameObject u)
    {
        RTSUnitIdentity id = u.GetComponent<RTSUnitIdentity>();
        if (id == null || id.factionId != factionId) return false;
        if (squadKey != "" && id.squadKey != squadKey) return false;
        return u.GetComponent<RTSSoldierAI>() != null;
    }
    private float SquadSpeed(bool sprint)
    {
        float slowest = 999f;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject u in units)
        {
            if (!IsMember(u)) continue;
            RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
            if (ai.IsDowned() || ai.surrendered) continue;
            float s = ai.SpeedLimit(sprint);
            if (s < slowest) slowest = s;
        }
        if (slowest > 900f) slowest = 0f;
        anchorSpeed = slowest;
        return slowest;
    }
    private Vector3 SlotOffset(int index, int count)
    {
        if (formation == 1)
            return new Vector3((index - (count - 1) * 0.5f) * spacing, 0f, 0f);
        // Coin : chef en pointe, paires en arrière sur les flancs.
        if (index == 0) return new Vector3(0f, 0f, spacing);
        int rank = Mathf.FloorToInt((index + 1) * 0.5f);
        float side = (index % 2 == 1) ? -1f : 1f;
        return new Vector3(side * rank * spacing, 0f, spacing - rank * spacing);
    }
    private int IssueOrder(int order, Vector3 destination, bool sprint)
    {
        if (surrendered) return 0;
        currentOrder = order;
        anchor = destination;
        hasAnchor = true;
        float speed = SquadSpeed(sprint);
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        int count = 0;
        foreach (GameObject u in units)
            if (IsMember(u) && u.GetComponent<RTSSoldierAI>().AcceptsOrders())
                count++;
        // Cap de l'ancre : les slots tournent vers la destination.
        Vector3 center = transform.position;
        Vector3 heading = destination - center;
        heading.y = 0f;
        if (heading.magnitude < 0.01f) heading = new Vector3(0f, 0f, 1f);
        heading = heading.normalized;
        Vector3 right = new Vector3(heading.z, 0f, -heading.x);
        int index = 0;
        int accepted = 0;
        foreach (GameObject u in units)
        {
            if (!IsMember(u)) continue;
            RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
            if (!ai.AcceptsOrders()) continue;
            Vector3 off = SlotOffset(index, count);
            Vector3 slot = destination + right * off.x + heading * off.z;
            ai.SetSlot(slot, order, speed);
            if (order == 4 || order == 5) ai.SnapToCover();
            index++;
            accepted++;
        }
        return accepted;
    }
    public int OrderMove(Vector3 destination)
    { orderName = "Move"; formation = 0; return IssueOrder(1, destination, false); }
    public int OrderSprint(Vector3 destination)
    { orderName = "Sprint"; formation = 0; return IssueOrder(2, destination, true); }
    public int OrderAttackMove(Vector3 destination)
    { orderName = "AttackMove"; formation = 0; return IssueOrder(3, destination, false); }
    public int OrderHoldPosition(Vector3 destination)
    { orderName = "HoldPosition"; formation = 1; return IssueOrder(4, destination, false); }
    public int OrderSuppressArea(Vector3 destination)
    { orderName = "SuppressArea"; formation = 1; return IssueOrder(5, destination, false); }
    public int OrderBoard(Vector3 destination)
    { orderName = "Board"; return IssueOrder(8, destination, false); }
    public int OrderRescueAndEscort(Vector3 destination)
    {
        orderName = "RescueAndEscort";
        RallyCivilians();
        return IssueOrder(7, destination, false);
    }
    // Action spéciale : chaque spécialiste déclenche la sienne
    // (grenade 40 mm, C4, désignation, réparation, soin…).
    public int OrderSpecialAbility()
    {
        if (surrendered) return 0;
        orderName = "SpecialAbility";
        currentOrder = 6;
        int used = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject u in units)
            if (IsMember(u) && u.GetComponent<RTSSoldierAI>().UseSpecialAbility())
                used++;
        return used;
    }
    private string TargetKind(GameObject u)
    {
        RTSUnitIdentity id = u.GetComponent<RTSUnitIdentity>();
        if (id == null) return "infantry";
        string t = id.unitType;
        if (t == "Helicopter" || t == "Aircraft" || t == "Drone") return "aircraft";
        if (t == "Tank" || t == "Armor" || t == "Vehicle" || t == "APC") return "armor";
        if (t == "Building") return "building";
        if (id.role == "Chef" || id.role == "SquadLeader") return "leader";
        RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
        if (ai != null && ai.SpecialtyName() != "Fusilier") return "specialist";
        return "infantry";
    }
    private int TargetScore(string specialty, string kind, float morale, int grouped)
    {
        if (specialty == "AntiTank")
        {
            if (kind == "armor") return 100;
            if (kind == "building") return 60;
            return -1;
        }
        if (specialty == "AA" || specialty == "AntiAir")
        {
            if (kind == "aircraft") return 100;
            return -1;
        }
        if (specialty == "MachineGunner")
        {
            if (kind == "infantry" || kind == "specialist" || kind == "leader")
                return 50 + grouped * 10 + (int)((100f - morale) * 0.3f);
            return -1;
        }
        if (specialty == "Sniper")
        {
            if (kind == "leader") return 100;
            if (kind == "specialist") return 80;
            if (kind == "infantry") return 40;
            return -1;
        }
        if (kind == "infantry" || kind == "specialist" || kind == "leader")
            return 50;
        return -1;
    }
    // Matrice de répartition : AT→blindés/bâtiments, AA→aéronefs
    // sinon veille, MG→infanterie groupée/moral bas, Sniper→chefs
    // et spécialistes, Fusilier/Chef→plus proche.
    public int AllocateTargets()
    {
        targetsAssigned = 0;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject u in units)
        {
            if (!IsMember(u)) continue;
            RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
            if (ai.IsDowned() || ai.surrendered) continue;
            string specialty = ai.SpecialtyName();
            GameObject best = null;
            string bestKind = "";
            int bestScore = -1;
            float bestDist = targetScanRange;
            foreach (GameObject e in units)
            {
                RTSUnitIdentity eid = e.GetComponent<RTSUnitIdentity>();
                if (eid == null || eid.factionId == factionId || !eid.alive) continue;
                float d = Vector3.Distance(u.transform.position, e.transform.position);
                if (d > targetScanRange) continue;
                string kind = TargetKind(e);
                float morale = 100f;
                RTSUnitMorale em = e.GetComponent<RTSUnitMorale>();
                if (em != null) morale = em.moralePercent;
                int grouped = 0;
                foreach (GameObject n in units)
                {
                    RTSUnitIdentity nid = n.GetComponent<RTSUnitIdentity>();
                    if (nid == null || nid.factionId == factionId || n == e) continue;
                    if (Vector3.Distance(e.transform.position, n.transform.position) <= 6f)
                        grouped++;
                }
                int score = TargetScore(specialty, kind, morale, grouped);
                if (score < 0) continue;
                if (specialty == "Sniper") score = score + (int)(d * 0.2f);
                if (score > bestScore || (score == bestScore && d < bestDist))
                { bestScore = score; bestDist = d; best = e; bestKind = kind; }
            }
            if (best != null)
            {
                ai.AssignTarget(bestKind, best.name);
                targetsAssigned++;
            }
            else if (specialty == "AA" || specialty == "AntiAir")
                ai.AssignTarget("veille", "");
            else
                ai.AssignTarget("", "");
        }
        return targetsAssigned;
    }
    public int RallyCivilians()
    {
        GameObject[] civils = GameObject.FindGameObjectsWithTag(civilianTag);
        escortedCivilians = civils.Length;
        return escortedCivilians;
    }
    private void Think()
    {
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        memberCount = 0;
        aliveCount = 0;
        int downOrPanicking = 0;
        float moraleSum = 0f;
        Vector3 centroid = new Vector3(0f, 0f, 0f);
        RTSSoldierAI leader = null;
        RTSSoldierAI bestSuccessor = null;
        bool leaderDown = false;
        foreach (GameObject u in units)
        {
            if (!IsMember(u)) continue;
            RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
            memberCount++;
            centroid = centroid + u.transform.position;
            if (!ai.IsDowned()) aliveCount++;
            if (ai.IsDowned() || ai.IsPanicking()) downOrPanicking++;
            RTSUnitMorale m = u.GetComponent<RTSUnitMorale>();
            moraleSum += (m != null) ? m.moralePercent : 100f;
            if (ai.isLeader && !ai.IsDowned()) leader = ai;
            if (ai.isLeader && ai.IsDowned()) leaderDown = true;
            if (!ai.IsDowned() && !ai.surrendered &&
                (bestSuccessor == null || ai.experience > bestSuccessor.experience))
                bestSuccessor = ai;
        }
        if (memberCount > 0)
        {
            squadMoralePercent = moraleSum / memberCount;
            centroid = centroid * (1f / memberCount);
        }
        // Vitesse d'escouade rafraîchie à chaque boucle : fatigue
        // et épuisement changent pendant le déplacement, le membre
        // le plus lent re-bride tout le monde sans nouvel ordre.
        if (!surrendered && hasAnchor &&
            (currentOrder == 1 || currentOrder == 2 || currentOrder == 3 ||
             currentOrder == 7 || currentOrder == 8))
        {
            float speed = SquadSpeed(currentOrder == 2);
            foreach (GameObject u in units)
            {
                if (!IsMember(u)) continue;
                RTSSoldierAI ai = u.GetComponent<RTSSoldierAI>();
                if (ai.AcceptsOrders()) ai.ApplySquadSpeed(speed);
            }
        }
        // Succession : chef à terre → plus expérimenté promu, props
        // béret/antenne activés, choc de moral d'escouade. Une
        // escouade sans chef désigné ne promeut personne : un
        // spécialiste ne doit pas perdre sa spécialité d'office.
        if (leader == null && bestSuccessor != null && memberCount > 0 &&
            (leaderDown || lastLeaderName != ""))
        {
            bool hadLeader = true;
            bestSuccessor.PromoteToLeader();
            leader = bestSuccessor;
            if (hadLeader)
            {
                leaderSuccessions++;
                foreach (GameObject u in units)
                {
                    if (!IsMember(u)) continue;
                    RTSUnitMorale m = u.GetComponent<RTSUnitMorale>();
                    if (m != null) m.ApplyShock(leaderDownMoraleShock);
                }
            }
        }
        if (leader != null)
        {
            leaderName = leader.gameObject.name;
            lastLeaderName = leaderName;
        }
        // Reddition : >60 % à terre/panique et ennemi proche des
        // soldats (centroïde de l'escouade), pas du transform du
        // manager qui reste immobile là où il a été posé.
        if (!surrendered && memberCount > 0 &&
            downOrPanicking > memberCount * surrenderDownFraction)
        {
            bool enemyNear = false;
            foreach (GameObject e in units)
            {
                RTSUnitIdentity eid = e.GetComponent<RTSUnitIdentity>();
                if (eid == null || eid.factionId == factionId || !eid.alive) continue;
                if (Vector3.Distance(centroid, e.transform.position) <= surrenderEnemyRange)
                    enemyNear = true;
            }
            if (enemyNear)
            {
                surrendered = true;
                currentOrder = 0;
                orderName = "Surrender";
                foreach (GameObject u in units)
                    if (IsMember(u)) u.GetComponent<RTSSoldierAI>().Surrender();
            }
        }
        // Civils escortés : slots arrière de formation.
        if (escortedCivilians > 0 && hasAnchor)
        {
            GameObject[] civils = GameObject.FindGameObjectsWithTag(civilianTag);
            int i = 0;
            foreach (GameObject c in civils)
            {
                NavMeshAgent nav = c.GetComponent<NavMeshAgent>();
                if (nav != null)
                    nav.SetDestination(anchor + new Vector3(
                        (i - (civils.Length - 1) * 0.5f) * spacing, 0f, -spacing * 2f));
                i++;
            }
        }
    }
    void Update()
    {
        thinkTimer -= Time.deltaTime;
        if (thinkTimer <= 0f)
        {
            thinkTimer = thinkInterval;
            Think();
        }
    }
}
