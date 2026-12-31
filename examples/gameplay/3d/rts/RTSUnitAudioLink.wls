// RTSUnitAudioLink — raccord sons <-> gameplay d'une unité RTS.
//
// À attacher à chaque unité, à côté de RTSUnitAudio et d'une
// Audio Source de scène (spatial/mixer réglés dans l'Inspector,
// visibles avant Play). Même patron que RTSUnitAmmoLink : le
// combat, les ordres, le moral et la santé restent inchangés,
// ce lien observe leurs champs publiés et déclenche les sons
// de RTSUnitAudio (NotifyFired / NotifyOrder / ...). Aucun
// émetteur créé au Play, aucune valeur propre à une scène,
// deux factions, mêmes règles.
//
// Événements observés (fronts montants / deltas, jamais un
// état continu, donc pas de spam) :
//   tir        RTSUnitCombat.shotsFired augmente
//   contact    RTSUnitCombat.hasTarget passe à vrai
//   ordre      RTSSoldierAI.currentOrder change (non nul)
//   sélection  RTSUnitOrders.selected passe à vrai
//   blessé     RTSUnitHealth.totalDamageReceived augmente
//              (+ impact), voix « hurt »
//   panique    RTSUnitMorale.panicking passe à vrai
//   à terre    RTSUnitHealth.dead, RTSUnitIdentity.alive
//              tombe, ou RTSSoldierAI.downed passe à vrai
//   explosion  RTSSoldierAI.specialUses augmente sur une
//              capacité explosive (grenade40, c4, rocket,
//              manpads)
//
// Prérequis santé : la version gameplay de RTSUnitHealth
// (totalDamageReceived / dead), la même que celle dont
// RTSUnitCombat dépend déjà. Sans RTSUnitAudio sur l'unité,
// le lien ne fait rien. La polyphonie reste bornée par
// RTSUnitAudio (intervalle de tir, plafond par seconde, une
// voix à la fois) ; ce lien ajoute un plafond de demandes de
// tir par frame et un anti-répétition du contact.
using UnityEngine;

public class RTSUnitAudioLink : MonoBehaviour
{
    [Header("Événements sonores")]
    public bool playShotSounds = true;
    public bool playImpactSounds = true;
    public bool playExplosionSounds = true;
    public bool playContactVoice = true;
    public bool playOrderVoice = true;
    public bool playSelectionVoice = true;
    public bool playHurtVoice = true;
    public bool playPanicVoice = true;
    public bool playDownVoice = true;

    [Header("Bornes")]
    [Tooltip("Demandes de son de tir max par frame (la borne fine reste dans RTSUnitAudio).")]
    [Min(1)] public int maxShotSoundsPerFrame = 4;
    [Tooltip("Dégâts reçus min depuis le dernier son pour rejouer impact + voix blessé.")]
    [Min(0f)] public float hurtMinDamage = 1f;
    [Tooltip("Anti-répétition de la voix contact si la cible clignote (s).")]
    [Min(0f)] public float contactCooldown = 6f;
    [Tooltip("Déduire RTSUnitAudio.weaponType de RTSSoldierAI.specialty.")]
    public bool syncWeaponType = true;

    [Header("État (lecture)")]
    public int shotSoundsRequested = 0;
    public int explosionsRequested = 0;
    public int contactVoices = 0;
    public int orderVoices = 0;
    public int hurtVoices = 0;
    public int panicVoices = 0;
    public int downVoices = 0;
    public string lastEvent = "";

    private RTSUnitAudio unitAudio;
    private RTSUnitCombat combat;
    private RTSUnitHealth health;
    private RTSUnitMorale morale;
    private RTSUnitOrders orders;
    private RTSSoldierAI soldier;
    private RTSUnitIdentity identity;
    private bool initialized = false;
    private int lastShots = 0;
    private bool lastHasTarget = false;
    private int lastOrder = 0;
    private bool lastSelected = false;
    private float lastDamage = 0f;
    private bool lastPanicking = false;
    private bool downLatched = false;
    private bool pendingDown = false;
    private bool pendingPanic = false;
    private int lastSpecialUses = 0;
    private float contactTimer = 0f;
    private string lastSpecialty = "";

    private void Resolve()
    {
        if (unitAudio == null) unitAudio = GetComponent<RTSUnitAudio>();
        if (combat == null) combat = GetComponent<RTSUnitCombat>();
        if (health == null) health = GetComponent<RTSUnitHealth>();
        if (morale == null) morale = GetComponent<RTSUnitMorale>();
        if (orders == null) orders = GetComponent<RTSUnitOrders>();
        if (soldier == null) soldier = GetComponent<RTSSoldierAI>();
        if (identity == null) identity = GetComponent<RTSUnitIdentity>();
    }

    private void CaptureBaseline()
    {
        if (combat != null)
        {
            lastShots = combat.shotsFired;
            lastHasTarget = combat.hasTarget;
        }
        if (soldier != null)
        {
            lastOrder = soldier.currentOrder;
            lastSpecialUses = soldier.specialUses;
        }
        if (orders != null)
            lastSelected = orders.selected;
        if (health != null)
            lastDamage = health.totalDamageReceived;
        if (morale != null)
            lastPanicking = morale.panicking;
        downLatched = IsDown();
    }

    private bool IsDown()
    {
        if (health != null && health.dead)
            return true;
        if (identity != null && !identity.alive)
            return true;
        if (soldier != null && soldier.downed)
            return true;
        return false;
    }

    private void SyncWeaponType()
    {
        if (!syncWeaponType || soldier == null)
            return;
        string s = soldier.specialty;
        if (s == lastSpecialty)
            return;
        lastSpecialty = s;
        if (s == "MachineGunner" || s == "Mitrailleur")
            unitAudio.weaponType = "machinegun";
        else if (s == "AntiTank" || s == "Antichar")
            unitAudio.weaponType = "antitank";
        else if (s == "AA" || s == "AntiAir")
            unitAudio.weaponType = "manpads";
        else if (s == "Grenadier")
            unitAudio.weaponType = "grenadier";
        else if (s == "Sniper" || s == "TireurElite")
            unitAudio.weaponType = "sniper";
        else
            unitAudio.weaponType = "rifle";
    }

    void Start()
    {
        Resolve();
        CaptureBaseline();
        initialized = true;
    }

    void Update()
    {
        Resolve();
        if (unitAudio == null)
            return;
        if (!initialized)
        {
            CaptureBaseline();
            initialized = true;
            return;
        }
        if (contactTimer > 0f)
            contactTimer -= Time.deltaTime;
        SyncWeaponType();

        // À terre d'abord : priorité voix sur tout le reste.
        bool down = IsDown();
        if (down && !downLatched)
        {
            downLatched = true;
            if (playDownVoice)
                pendingDown = true;
        }
        else if (!down)
        {
            downLatched = false;
            pendingDown = false;
        }
        // Réessayée jusqu'à lecture : une porte voix occupée
        // (réplique en cours) ne doit pas avaler l'événement.
        if (pendingDown && unitAudio.PlayVoice("down"))
        {
            pendingDown = false;
            downVoices++;
            lastEvent = "down";
        }

        // Panique : front montant du moral.
        if (morale != null)
        {
            if (morale.panicking && !lastPanicking && playPanicVoice)
                pendingPanic = true;
            if (!morale.panicking)
                pendingPanic = false;
            lastPanicking = morale.panicking;
        }

        if (pendingPanic && !pendingDown
            && unitAudio.PlayVoice("panic"))
        {
            pendingPanic = false;
            panicVoices++;
            lastEvent = "panic";
        }

        // Blessé : dégâts réellement reçus depuis le dernier son.
        if (health != null)
        {
            float received = health.totalDamageReceived - lastDamage;
            if (received >= Mathf.Max(0.01f, hurtMinDamage))
            {
                lastDamage = health.totalDamageReceived;
                if (playImpactSounds)
                    unitAudio.PlayImpact();
                if (playHurtVoice && !down)
                {
                    unitAudio.NotifyHurt();
                    hurtVoices++;
                    lastEvent = "hurt";
                }
            }
            else if (received < 0f)
            {
                lastDamage = health.totalDamageReceived;
            }
        }

        // Tir : un son par tir réel parti, borné par frame ici
        // et par intervalle/plafond dans RTSUnitAudio.
        if (combat != null)
        {
            int fired = combat.shotsFired - lastShots;
            if (fired > 0)
            {
                lastShots = combat.shotsFired;
                if (playShotSounds && !down)
                {
                    int count = fired;
                    if (count > maxShotSoundsPerFrame)
                        count = maxShotSoundsPerFrame;
                    for (int i = 0; i < count; i++)
                    {
                        unitAudio.NotifyFired();
                        shotSoundsRequested++;
                    }
                    lastEvent = "shot";
                }
            }
            else if (fired < 0)
            {
                lastShots = combat.shotsFired;
            }

            // Contact : première acquisition de cible.
            if (combat.hasTarget && !lastHasTarget
                && playContactVoice && contactTimer <= 0f && !down)
            {
                unitAudio.NotifyContact();
                contactVoices++;
                contactTimer = Mathf.Max(0f, contactCooldown);
                lastEvent = "contact";
            }
            lastHasTarget = combat.hasTarget;
        }

        // Ordre d'escouade : changement d'ordre non nul.
        if (soldier != null)
        {
            if (soldier.currentOrder != lastOrder)
            {
                lastOrder = soldier.currentOrder;
                if (playOrderVoice && lastOrder != 0 && !down)
                {
                    unitAudio.NotifyOrder();
                    orderVoices++;
                    lastEvent = "order";
                }
            }

            // Capacité spéciale explosive réellement utilisée.
            if (soldier.specialUses > lastSpecialUses)
            {
                lastSpecialUses = soldier.specialUses;
                string ability = soldier.specialAbilityName;
                bool explosive = ability == "grenade40"
                    || ability == "c4" || ability == "rocket"
                    || ability == "manpads";
                if (playExplosionSounds && explosive && !down)
                {
                    unitAudio.NotifyExplosion();
                    explosionsRequested++;
                    lastEvent = "explosion";
                }
            }
            else if (soldier.specialUses < lastSpecialUses)
            {
                lastSpecialUses = soldier.specialUses;
            }
        }

        // Sélection joueur : accusé de réception vocal.
        if (orders != null)
        {
            if (orders.selected && !lastSelected
                && playSelectionVoice && !down)
            {
                unitAudio.NotifyOrder();
                orderVoices++;
                lastEvent = "selection";
            }
            lastSelected = orders.selected;
        }
    }
}
