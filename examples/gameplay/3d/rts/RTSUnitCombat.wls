// RTSUnitCombat — tir à vue pour une unité RTS (les deux camps).
//
// Script de jeu réutilisable (WL-ENGINE-001 : le gameplay vit dans les
// scripts du projet, pas dans le moteur). À attacher à chaque unité, quel
// que soit son camp : l'unité cherche l'ennemi vivant le plus proche
// (faction différente de la sienne, lue sur RTSUnitIdentity), s'oriente
// vers lui et tire dès qu'il est à portée avec une ligne de vue dégagée.
//
// Le tir est un hitscan : animation de tir (RTSUnitAnimation.Fire, trigger
// Animator "shoot") + dégâts réels via RTSUnitHealth.TakeDamage. Aucun
// projectile n'est simulé. La ligne de vue est un Physics.RaycastAll entre
// l'œil du tireur et le torse de la cible : un obstacle (bâtiment, terrain)
// bloque le tir.
//
// Sous le feu, l'unité se repositionne (couvert tagué "Cover" de
// préférence, sinon strafe latéral) tout en continuant de tirer, puis
// ressort de couvert ; un ordre explicite du joueur reste prioritaire.
//
// Tous les réglages sont des champs publics modifiables dans l'Inspector ;
// aucune valeur n'est propre à une scène. L'orientation suit la convention
// moteur (avant local +Z, cf. REALISTIC.FIX.FACING / PR #946) : aucune
// compensation 180° n'est nécessaire ni appliquée.
using UnityEngine;
using UnityEngine.AI;

public class RTSUnitCombat : MonoBehaviour
{
    [Header("Ciblage")]
    [Tooltip("Tag des unités cherchées comme cibles potentielles.")]
    public string unitTag = "RTSUnit";
    [Tooltip("Distance (m) à laquelle un ennemi est repéré.")]
    [Min(0f)] public float detectionRange = 32f;
    [Tooltip("Distance (m) maximale de tir.")]
    [Min(0f)] public float attackRange = 24f;
    [Tooltip("Intervalle (s) entre deux recherches de cible.")]
    [Min(0.05f)] public float scanInterval = 0.25f;

    [Header("Tir")]
    [Tooltip("Dégâts par tir, appliqués via RTSUnitHealth.TakeDamage.")]
    [Min(0f)] public float attackDamage = 8f;
    [Tooltip("Cadence : secondes entre deux tirs.")]
    [Min(0.05f)] public float fireInterval = 0.9f;
    [Tooltip("Exiger une ligne de vue dégagée (raycast) pour tirer.")]
    public bool requireLineOfSight = true;
    [Tooltip("Hauteur (m) de l'œil du tireur pour la ligne de vue.")]
    public float eyeHeight = 1.5f;
    [Tooltip("Hauteur (m) visée sur la cible pour la ligne de vue.")]
    public float aimHeight = 1.4f;
    [Tooltip("Les autres unités bloquent-elles la ligne de vue ?")]
    public bool unitsBlockSight = false;

    [Header("Comportement")]
    [Tooltip("Avancer vers l'ennemi jusqu'à la portée préférée. Faux = tenir la position.")]
    public bool chaseTarget = false;
    [Tooltip("Distance (m) d'engagement préférée : avec chaseTarget, l'unité avance jusque-là même déjà à portée de tir. 0 = 75 % de attackRange.")]
    [Min(0f)] public float preferredRange = 0f;
    [Tooltip("S'arrêter pour tirer une fois la portée préférée atteinte.")]
    public bool stopToFire = true;
    [Tooltip("Vitesse de rotation vers la cible (degrés/s).")]
    [Min(1f)] public float turnSpeed = 360f;
    [Tooltip("PERF P0 : déplacement minimal de la destination de poursuite (m) pour rappeler SetDestination avant l'intervalle.")]
    [Min(0f)] public float advanceMinMove = 1f;
    [Tooltip("PERF P0 : intervalle minimal (s) entre deux SetDestination de poursuite à destination quasi immobile.")]
    [Min(0f)] public float advanceMinInterval = 0.25f;

    [Header("Repositionnement sous le feu")]
    [Tooltip("Se déplacer latéralement / vers un couvert quand l'unité encaisse des dégâts, au lieu de rester statique.")]
    public bool repositionUnderFire = true;
    [Tooltip("Distance (m) du déplacement latéral de repositionnement.")]
    [Min(0.5f)] public float repositionDistance = 3.5f;
    [Tooltip("Délai (s) après un impact avant de se repositionner.")]
    [Min(0f)] public float underFireDelay = 0.5f;
    [Tooltip("Temps minimal (s) entre deux repositionnements (anti-jitter).")]
    [Min(0.5f)] public float repositionCooldown = 2.5f;
    [Tooltip("Préférer un point de couvert (tag coverTag) au strafe latéral.")]
    public bool preferCover = true;
    [Tooltip("Tag des décors de couvert cherchés dans la scène.")]
    public string coverTag = "Cover";
    [Tooltip("Rayon (m) de recherche d'un couvert proche.")]
    [Min(1f)] public float coverSearchRange = 12f;
    [Tooltip("Distance (m) derrière le couvert où l'unité se poste.")]
    [Min(0.3f)] public float coverStandOff = 1.4f;
    [Tooltip("Temps (s) à couvert, ligne de vue bloquée, avant de ressortir tirer.")]
    [Min(0f)] public float coverHoldTime = 1.8f;
    [Tooltip("Rayon maximal (m) autour du point d'engagement : l'unité ne dérive pas indéfiniment.")]
    [Min(1f)] public float anchorRadius = 9f;

    [Header("État (lecture)")]
    public bool hasTarget = false;
    public float targetDistance = 0f;
    public bool lineOfSightClear = false;
    public int shotsFired = 0;
    public bool repositioning = false;
    public int repositions = 0;

    private RTSUnitIdentity identity;
    private RTSUnitHealth health;
    private RTSUnitAnimation unitAnimation;
    private NavMeshAgent agent;
    private GameObject target;
    private RTSUnitHealth targetHealth;
    private float scanTimer = 0f;
    private float fireTimer = 0f;
    private float lastDamageReceived = 0f;
    private float underFireTimer = -1f;
    private float cooldownTimer = 0f;
    private float peekTimer = -1f;
    private bool underFirePending = false;
    private bool peekPending = false;
    private float sinceDamage = 999f;
    private bool engaged = false;
    private bool savedUpdateRotation = true;
    private Vector3 repositionDestination;
    private Vector3 advanceDestination;
    private bool hasAdvanceDestination = false;
    private float advanceTimer = 999f;
    private bool advancePathAccepted = false;
    private Vector3 anchor;
    private Vector3 coverPoint;
    private bool hasAnchor = false;

    void Awake()
    {
        identity = GetComponent<RTSUnitIdentity>();
        health = GetComponent<RTSUnitHealth>();
        unitAnimation = GetComponent<RTSUnitAnimation>();
        agent = GetComponent<NavMeshAgent>();
    }

    void Update()
    {
        if (identity == null || !identity.alive)
            return;
        if (health != null && !health.IsAlive())
            return;

        fireTimer -= Time.deltaTime;
        advanceTimer += Time.deltaTime;
        scanTimer -= Time.deltaTime;
        cooldownTimer -= Time.deltaTime;
        sinceDamage += Time.deltaTime;
        if (underFireTimer >= 0f)
            underFireTimer -= Time.deltaTime;
        if (peekTimer >= 0f)
            peekTimer -= Time.deltaTime;

        // Sous le feu : un impact reçu arme le repositionnement. Le même
        // mécanisme sert aux deux camps (dégâts lus sur RTSUnitHealth).
        if (health != null && health.totalDamageReceived > lastDamageReceived)
        {
            lastDamageReceived = health.totalDamageReceived;
            sinceDamage = 0f;
            engaged = true;
            if (repositionUnderFire && !repositioning)
                underFireTimer = underFireDelay;
                underFirePending = true;
        }

        if (scanTimer <= 0f)
        {
            scanTimer = scanInterval;
            AcquireTarget();
        }

        if (target == null)
        {
            hasTarget = false;
            lineOfSightClear = false;
            EndReposition(false);
            return;
        }

        Vector3 toTarget = target.transform.position - transform.position;
        toTarget.y = 0f;
        targetDistance = toTarget.magnitude;
        hasTarget = true;

        if (targetDistance > detectionRange)
        {
            target = null;
            hasTarget = false;
            EndReposition(false);
            return;
        }

        if (!hasAnchor)
        {
            anchor = transform.position;
            hasAnchor = true;
        }

        // Un ordre explicite du joueur (formation/déplacement) est
        // prioritaire : il interrompt le repositionnement autonome et
        // n'est jamais annulé par le tir.
        if (HasPlayerOrder())
        {
            EndReposition(true);
            anchor = transform.position;
            lineOfSightClear = targetDistance <= attackRange &&
                (!requireLineOfSight || HasLineOfSight());
            if (lineOfSightClear && fireTimer <= 0f)
            {
                fireTimer = fireInterval;
                Fire();
            }
            return;
        }

        FaceTarget(toTarget);
        lineOfSightClear = !requireLineOfSight || HasLineOfSight();

        // Arrivée au point de repositionnement : on rend la rotation à
        // l'agent ; à couvert (vue bloquée ou hors de portée), on ressort
        // après coverHoldTime.
        if (repositioning && agent != null &&
            Vector3.Distance(transform.position, repositionDestination) < 0.7f)
        {
            EndReposition(true);
            if ((!lineOfSightClear || targetDistance > attackRange) && engaged)
            {
                peekTimer = coverHoldTime;
                peekPending = true;
            }
        }

        if (targetDistance > attackRange)
        {
            // En route vers un couvert, on finit le trajet même si le
            // point est légèrement hors de portée : la ressortie suit.
            if (repositioning)
                return;
            if (repositionUnderFire && peekPending && peekTimer <= 0f &&
                cooldownTimer <= 0f && engaged && sinceDamage < 8f)
            {
                peekPending = false;
                StartReposition(toTarget, false);
                return;
            }
            if (chaseTarget && agent != null)
            {
                anchor = transform.position;
                AdvanceTo(toTarget);
            }
            return;
        }

        // Déclenchement : impact encaissé, délai écoulé, cooldown fini.
        if (repositionUnderFire && !repositioning && underFirePending &&
            underFireTimer <= 0f && cooldownTimer <= 0f && lineOfSightClear)
        {
            underFirePending = false;
            StartReposition(toTarget, true);
        }
        // Ressortie de couvert : vue bloquée après un engagement, on se
        // décale latéralement pour retrouver une ligne de tir.
        else if (repositionUnderFire && !repositioning && peekPending &&
            peekTimer <= 0f && cooldownTimer <= 0f && !lineOfSightClear &&
            engaged && sinceDamage < 8f)
        {
            peekPending = false;
            StartReposition(toTarget, false);
        }

        // Avance d'engagement : à portée de tir mais plus loin que la
        // portée préférée, une unité en chasse continue d'avancer en
        // tirant au lieu de se figer dès le premier contact. Sans cela,
        // le camp déjà à portée reste statique pendant que l'autre
        // parcourt la distance qui le sépare de ses couverts.
        if (chaseTarget && !repositioning && lineOfSightClear &&
            targetDistance > PreferredRange() && agent != null)
        {
            anchor = transform.position;
            AdvanceTo(toTarget);
            if (fireTimer <= 0f)
            {
                fireTimer = fireInterval;
                Fire();
            }
            return;
        }

        if (!repositioning && stopToFire && agent != null && agent.hasPath)
            agent.ResetPath();

        if (!lineOfSightClear)
        {
            // Ennemi en chasse déjà engagé mais vue bloquée par un décor :
            // il avance pour retrouver le contact au lieu de rester figé.
            if (chaseTarget && engaged && !repositioning && agent != null &&
                sinceDamage >= 8f)
                AdvanceTo(toTarget);
            return;
        }

        if (fireTimer <= 0f)
        {
            fireTimer = fireInterval;
            Fire();
        }
    }

    private float PreferredRange()
    {
        if (preferredRange > 0f)
            return preferredRange;
        return attackRange * 0.75f;
    }

    // Point de chasse à la portée préférée, pas sur la cible elle-même
    // (destination dans l'obstacle dynamique de la cible = refusée).
    private Vector3 ChasePoint(Vector3 toTarget)
    {
        Vector3 forward = toTarget.normalized;
        Vector3 point = target.transform.position -
            forward * PreferredRange();
        point.y = transform.position.y;
        return point;
    }

    // Avance autonome vers la portée préférée. La destination est
    // mémorisée pour la distinguer d'un ordre explicite du joueur :
    // sans cela, chaseTarget masquait les ordres natifs de formation.
    //
    // PERF P0 : SetDestination (recalcul de chemin) n'est rappelé que si
    // la destination a bougé de plus de advanceMinMove, si
    // advanceMinInterval s'est écoulé, ou s'il n'y a plus de chemin alors
    // que le dernier envoi avait été accepté (chemin consommé ou effacé).
    // Un envoi refusé (pas de chemin) n'est retenté qu'à l'intervalle,
    // sinon une destination inatteignable relancerait un A* par frame.
    // Avant : un SetDestination par frame et par unité en poursuite.
    private void AdvanceTo(Vector3 toTarget)
    {
        Vector3 destination = ChasePoint(toTarget);
        bool moved = !hasAdvanceDestination ||
            Vector3.Distance(destination, advanceDestination) > advanceMinMove;
        bool due = advanceTimer >= advanceMinInterval;
        bool pathLost = !agent.hasPath && advancePathAccepted;
        if (!moved && !due && !pathLost)
            return;
        advanceDestination = destination;
        hasAdvanceDestination = true;
        advanceTimer = 0f;
        advancePathAccepted = agent.SetDestination(advanceDestination);
    }

    // Ordre explicite en cours : RTSUnitOrders.moving (MoveTo/formation)
    // ou destination d'agent qui n'est ni notre repositionnement ni
    // notre avance autonome.
    private bool HasPlayerOrder()
    {
        RTSUnitOrders orders = GetComponent<RTSUnitOrders>();
        if (orders != null && orders.moving)
            return true;
        if (agent == null || !agent.hasPath)
            return false;
        if (repositioning &&
            Vector3.Distance(agent.destination, repositionDestination) <= 0.7f)
            return false;
        if (hasAdvanceDestination &&
            Vector3.Distance(agent.destination, advanceDestination) <= 0.7f)
            return false;
        Vector3 destination = agent.destination;
        destination.y = 0f;
        Vector3 here = transform.position;
        here.y = 0f;
        return Vector3.Distance(destination, here) > 0.7f;
    }

    // Choisit un point de couvert proche (derrière un décor tagué
    // coverTag, vue de la cible bloquée de préférence) ou, à défaut, un
    // strafe latéral déterministe (côté alterné à chaque fois). Le
    // déplacement passe par le NavMeshAgent : pas de traversée de mur.
    // Pendant le trajet, updateRotation est coupé pour garder le facing
    // vers la cible (déplacement latéral AN.07-09, convention #946).
    private void StartReposition(Vector3 toTarget, bool toCover)
    {
        if (agent == null)
            return;
        Vector3 destination = transform.position;
        bool found = false;
        if (toCover && preferCover)
            found = FindCoverPoint();
            destination = coverPoint;
        if (!found)
        {
            Vector3 forward = toTarget.normalized;
            float side = 1f;
            if ((identity.unitId + repositions) % 2 == 0)
                side = -1f;
            Vector3 lateral = new Vector3(-forward.z, 0f, forward.x);
            destination = transform.position +
                lateral * (side * repositionDistance) -
                forward * (repositionDistance * 0.25f);
        }
        // Anti-dérive : rester dans le rayon d'ancrage de l'engagement.
        Vector3 fromAnchor = destination - anchor;
        fromAnchor.y = 0f;
        if (fromAnchor.magnitude > anchorRadius)
            destination = anchor + fromAnchor.normalized * anchorRadius;
        // Rester à portée de tir : un strafe qui éloigne au-delà de
        // attackRange créerait un statu quo hors de portée des deux camps.
        Vector3 toDest = destination - target.transform.position;
        toDest.y = 0f;
        float maxRange = attackRange - 1.5f;
        if (!found && maxRange > 1f && toDest.magnitude > maxRange)
            destination = target.transform.position +
                toDest.normalized * maxRange;
        destination.y = transform.position.y;
        if (!agent.SetDestination(destination))
        {
            // Point refusé par le NavMesh : repli latéral opposé.
            Vector3 forward = toTarget.normalized;
            Vector3 lateral = new Vector3(forward.z, 0f, -forward.x);
            destination = transform.position +
                lateral * repositionDistance;
            destination.y = transform.position.y;
            if (!agent.SetDestination(destination))
                return;
        }
        repositionDestination = destination;
        savedUpdateRotation = agent.updateRotation;
        agent.updateRotation = false;
        repositioning = true;
        repositions++;
        cooldownTimer = repositionCooldown;
    }

    private void EndReposition(bool arrived)
    {
        if (!repositioning)
            return;
        repositioning = false;
        if (agent != null)
        {
            agent.updateRotation = savedUpdateRotation;
            if (!arrived)
                agent.ResetPath();
        }
    }

    // Meilleur point derrière un décor de couvert : proche, et si
    // possible invisible depuis la cible (raycast cible -> point).
    private bool FindCoverPoint()
    {
        coverPoint = transform.position;
        GameObject[] covers = GameObject.FindGameObjectsWithTag(coverTag);
        float bestScore = coverSearchRange;
        bool found = false;
        foreach (GameObject cover in covers)
        {
            Vector3 away = cover.transform.position -
                target.transform.position;
            away.y = 0f;
            if (away.sqrMagnitude < 0.01f)
                continue;
            Vector3 stand = cover.transform.position +
                away.normalized * coverStandOff;
            stand.y = transform.position.y;
            float travel = Vector3.Distance(transform.position, stand);
            if (travel > coverSearchRange || travel < 0.8f)
                continue;
            float score = travel;
            if (!LineBlocked(target.transform.position, stand))
                score += 4f;
            if (score < bestScore)
            {
                bestScore = score;
                coverPoint = stand;
                found = true;
            }
        }
        return found;
    }

    // Un obstacle bloque-t-il le segment œil -> torse entre deux points ?
    private bool LineBlocked(Vector3 from, Vector3 to)
    {
        Vector3 eye = from + Vector3.up * eyeHeight;
        Vector3 chest = to + Vector3.up * aimHeight;
        Vector3 direction = chest - eye;
        float distance = direction.magnitude;
        if (distance < 0.01f)
            return false;
        RaycastHit[] hits = Physics.RaycastAll(
            eye, direction.normalized, distance);
        foreach (RaycastHit hit in hits)
        {
            if (hit.distance >= distance - 0.6f)
                continue;
            GameObject hitObject = hit.collider.gameObject;
            if (hitObject == gameObject || hitObject == target)
                continue;
            if (!unitsBlockSight && hitObject.tag == unitTag)
                continue;
            return true;
        }
        return false;
    }

    // Cherche l'ennemi vivant le plus proche dans le rayon de détection.
    // Le camp est lu sur RTSUnitIdentity.factionId : le même script sert
    // au joueur et à l'ennemi, sans valeur de faction codée en dur.
    private void AcquireTarget()
    {
        target = null;
        targetHealth = null;
        float best = detectionRange;
        GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
        foreach (GameObject unit in units)
        {
            if (unit == gameObject)
                continue;
            RTSUnitIdentity other = unit.GetComponent<RTSUnitIdentity>();
            if (other == null || !other.alive)
                continue;
            if (other.factionId == identity.factionId)
                continue;
            RTSUnitHealth otherHealth = unit.GetComponent<RTSUnitHealth>();
            if (otherHealth != null && !otherHealth.IsAlive())
                continue;
            float distance = Vector3.Distance(
                transform.position, unit.transform.position);
            if (distance <= best)
            {
                best = distance;
                target = unit;
                targetHealth = otherHealth;
            }
        }
    }

    private void FaceTarget(Vector3 toTarget)
    {
        if (toTarget.sqrMagnitude < 0.0001f)
            return;
        Quaternion wanted = Quaternion.LookRotation(toTarget.normalized);
        transform.rotation = Quaternion.RotateTowards(
            transform.rotation, wanted, turnSpeed * Time.deltaTime);
    }

    // Ligne de vue œil -> torse (même raycast que LineBlocked).
    private bool HasLineOfSight()
    {
        return !LineBlocked(transform.position, target.transform.position);
    }

    private void Fire()
    {
        if (unitAnimation != null)
            unitAnimation.Fire();
        if (targetHealth != null)
            targetHealth.TakeDamage(attackDamage);
        shotsFired++;
        engaged = true;
    }
}
