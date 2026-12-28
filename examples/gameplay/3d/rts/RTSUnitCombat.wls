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
    [Tooltip("Avancer vers un ennemi hors de portée. Faux = tenir la position.")]
    public bool chaseTarget = false;
    [Tooltip("S'arrêter pour tirer quand la cible est à portée.")]
    public bool stopToFire = true;
    [Tooltip("Vitesse de rotation vers la cible (degrés/s).")]
    [Min(1f)] public float turnSpeed = 360f;

    [Header("État (lecture)")]
    public bool hasTarget = false;
    public float targetDistance = 0f;
    public bool lineOfSightClear = false;
    public int shotsFired = 0;

    private RTSUnitIdentity identity;
    private RTSUnitHealth health;
    private RTSUnitAnimation unitAnimation;
    private NavMeshAgent agent;
    private GameObject target;
    private RTSUnitHealth targetHealth;
    private float scanTimer = 0f;
    private float fireTimer = 0f;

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
        scanTimer -= Time.deltaTime;
        if (scanTimer <= 0f)
        {
            scanTimer = scanInterval;
            AcquireTarget();
        }

        if (target == null)
        {
            hasTarget = false;
            lineOfSightClear = false;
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
            return;
        }

        FaceTarget(toTarget);

        if (targetDistance > attackRange)
        {
            lineOfSightClear = false;
            if (chaseTarget && agent != null)
                agent.SetDestination(target.transform.position);
            return;
        }

        if (stopToFire)
        {
            RTSUnitOrders orders = GetComponent<RTSUnitOrders>();
            if (orders != null && orders.moving)
                orders.StopOrder();
            else if (agent != null)
                agent.ResetPath();
        }

        lineOfSightClear = !requireLineOfSight || HasLineOfSight();
        if (!lineOfSightClear)
            return;

        if (fireTimer <= 0f)
        {
            fireTimer = fireInterval;
            Fire();
        }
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

    // Ligne de vue œil -> torse. Un hit plus proche que la cible bloque,
    // sauf le tireur lui-même, la cible, et (par défaut) les autres unités.
    private bool HasLineOfSight()
    {
        Vector3 eye = transform.position + Vector3.up * eyeHeight;
        Vector3 chest = target.transform.position + Vector3.up * aimHeight;
        Vector3 direction = chest - eye;
        float distance = direction.magnitude;
        if (distance < 0.01f)
            return true;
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
            return false;
        }
        return true;
    }

    private void Fire()
    {
        if (unitAnimation != null)
            unitAnimation.Fire();
        if (targetHealth != null)
            targetHealth.TakeDamage(attackDamage);
        shotsFired++;
    }
}
