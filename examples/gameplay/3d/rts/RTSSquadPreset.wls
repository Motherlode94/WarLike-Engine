// RTSSquadPreset — configuration des 9 types d'escouades Iron
// Defiance, deux factions, mêmes règles. À attacher à CHAQUE modèle
// de membre (slotIndex 1..6) aux côtés des scripts du lot :
// RTSUnitIdentity, RTSUnitSpecialty, RTSSoldierAI, RTSUnitMorale,
// RTSUnitStamina, RTSUnitRescue, RTSUnitCarry et RTSMedic (médecin).
// Au Start (ou via Apply()), le preset pose rôle, catégorie,
// spécialité, capacités, expérience, vitesse et les paramètres
// Animator existants (Crouch/Interact du cerveau d'escouade,
// Downed/Stabilized du secours, Carrying/Carried du portage,
// Healing du médecin). Il ne crée ni modèle ni prop : catalogModelId
// désigne la variante catalogue à placer en scène (armes et
// équipements absents du catalogue restent documentés, jamais
// simulés par un prototype). Il ne touche ni à la faction, ni à la
// position, ni à l'état de santé : les deux factions partagent
// exactement la même configuration. Détail :
// docs/rts-escouades-secours.md.
using UnityEngine;

public class RTSSquadPreset : MonoBehaviour
{
    [Header("Type d'escouade")]
    [Tooltip("0 Infanterie, 1 Assaut, 2 Soutien/MG, 3 Antichar, 4 AA MANPADS, 5 Grenadier, 6 Sniper, 7 JTAC/radio, 8 Commando.")]
    [Range(0,8)] public int squadType = 0;
    [Tooltip("Place du membre dans l'escouade (1 = chef, 6 = médecin).")]
    [Range(1,6)] public int slotIndex = 1;
    [Tooltip("Appliquer la configuration au Start (production par copie incluse).")]
    public bool applyOnStart = true;
    [Tooltip("Facteur de vitesse Inspector appliqué à la vitesse du rôle.")]
    [Range(0.5f,1.5f)] public float speedFactor = 1f;

    [Header("Secours / portage / médecin")]
    [Tooltip("Activer la chute à terre + stabilisation (RTSUnitRescue).")]
    public bool rescueEnabled = true;
    [Tooltip("Activer le portage de blessé (RTSUnitCarry) pour les rôles aptes.")]
    public bool carryEnabled = true;
    [Tooltip("Activer soins/réanimation (RTSMedic) pour le slot médecin.")]
    public bool medicEnabled = true;
    [Range(0f,100f)] public float downedThreshold = 15f;
    [Min(1f)] public float bleedOutTime = 90f;
    [Min(0f)] public float stabilizeTime = 6f;
    [Min(0f)] public float rescueRange = 2.5f;
    [Min(0f)] public float pickupRange = 2.5f;
    [Range(0.1f,1f)] public float carrySpeedFactor = 0.6f;
    [Min(0f)] public float healRange = 3f;
    [Min(0f)] public float healPerSecond = 8f;
    [Tooltip("Charges de trousse du médecin (-1 = illimité).")]
    public int medkitCharges = 6;
    [Range(1f,100f)] public float reviveHealthPercent = 35f;
    [Min(0f)] public float reviveTime = 8f;

    [Header("Animation (paramètres Animator existants)")]
    [Tooltip("Booléen accroupi publié par RTSSoldierAI (couvert/tenue).")]
    public string crouchParam = "Crouch";
    [Tooltip("Booléen capacité spéciale publié par RTSSoldierAI.")]
    public string interactParam = "Interact";
    public string downedParam = "Downed";
    public string stabilizedParam = "Stabilized";
    public string carryingParam = "Carrying";
    public string carriedParam = "Carried";
    public string healingParam = "Healing";

    [Header("État (lecture)")]
    public string squadTypeName = "";
    public string category = "";
    public string role = "";
    public string specialty = "";
    public string catalogModelId = "";
    public string animationProfile = "";
    public string specialAbility = "";
    public int targetSize = 6;
    public string buildingType = "Caserne";
    public bool configured = false;
    public int appliedCount = 0;
    [Tooltip("Scripts du lot absents sur ce membre (à attacher en scène).")]
    public string missingComponents = "";

    void Start()
    {
        if (applyOnStart)
            Apply();
    }

    public string SquadTypeName()
    {
        if (squadType == 1) return "Assaut";
        if (squadType == 2) return "Soutien/MG";
        if (squadType == 3) return "Antichar";
        if (squadType == 4) return "AA MANPADS";
        if (squadType == 5) return "Grenadier";
        if (squadType == 6) return "Sniper";
        if (squadType == 7) return "JTAC/radio";
        if (squadType == 8) return "Commando";
        return "Infanterie";
    }

    // Catégorie RTSSquad / RTSUnitIdentity du type.
    public string CategoryName()
    {
        if (squadType == 1) return "Assaut";
        if (squadType == 2) return "Soutien";
        if (squadType == 3) return "Antichar";
        if (squadType == 4) return "AA MANPADS";
        if (squadType == 5) return "Grenadier";
        if (squadType == 6) return "Tireur d'élite";
        if (squadType == 7) return "JTAC";
        if (squadType == 8) return "Commando";
        return "Fusiliers";
    }

    // Rôle affiché (français) du slot pour ce type. Slot 1 chef,
    // slot 6 médecin dans les 9 types : secours toujours présent.
    public string RoleForSlot()
    {
        if (slotIndex == 1) return "Chef";
        if (slotIndex == 6) return "Médecin";
        if (squadType == 1 && slotIndex == 4) return "Grenadier";
        if (squadType == 2 && slotIndex <= 3) return "Mitrailleur";
        if (squadType == 3 && slotIndex <= 3) return "Antichar";
        if (squadType == 4 && slotIndex <= 3) return "Antiaérien";
        if (squadType == 5 && slotIndex <= 3) return "Grenadier";
        if (squadType == 5 && slotIndex == 5) return "Mitrailleur";
        if (squadType == 6 && slotIndex <= 3) return "Tireur d'élite";
        if (squadType == 6 && slotIndex == 4) return "Éclaireur";
        if (squadType == 7 && slotIndex == 2) return "JTAC";
        if (squadType == 7 && slotIndex == 3) return "Radio";
        if (squadType == 8 && slotIndex <= 4) return "Commando";
        if (squadType == 8 && slotIndex == 5) return "Grenadier";
        return "Fusilier";
    }

    // Code spécialité lu par RTSSoldierAI / RTSSquadManager
    // (matrice de cibles + capacité spéciale).
    public string SpecialtyForSlot()
    {
        string r = RoleForSlot();
        if (r == "Chef") return "Chef";
        if (r == "Médecin") return "Medic";
        if (r == "Mitrailleur") return "MachineGunner";
        if (r == "Antichar") return "AntiTank";
        if (r == "Antiaérien") return "AA";
        if (r == "Tireur d'élite") return "Sniper";
        if (r == "Éclaireur") return "Eclaireur";
        return r;
    }

    // Variante catalogue à placer pour ce slot. Uniquement des
    // modèles existants : variantes Tactical Pack sans prototype
    // (#981) ou fantassin moderne de base quand aucune variante
    // dédiée n'existe (MG, antichar, sniper, médecin : arme/équipement
    // catalogue à attacher en scène, rien n'est simulé).
    public string CatalogModelForSlot()
    {
        string r = RoleForSlot();
        if (r == "Chef")
            return "warlike-tactical-squad-leader-soldier";
        if (r == "Antiaérien")
            return "warlike-tactical-anti-air-manpads-soldier";
        if (r == "Grenadier")
            return "warlike-tactical-grenadier-breacher-soldier";
        if (r == "JTAC" || r == "Radio")
            return "warlike-tactical-radio-jtac-operator-soldier";
        if (r == "Commando")
            return "warlike-tactical-commando-soldier";
        return "warlike-tactical-modern-infantry-soldier";
    }

    // Profil d'animation du rôle : paramètres existants seulement
    // (Crouch/Interact + secours/portage/soin), aucun clip inventé.
    public string AnimationProfileForSlot()
    {
        string s = SpecialtyForSlot();
        if (s == "Chef") return "leader-rally-interact";
        if (s == "Medic") return "medic-healing";
        if (s == "MachineGunner") return "mg-crouch-suppress";
        if (s == "AntiTank") return "at-crouch-rocket";
        if (s == "AA") return "manpads-shoulder";
        if (s == "Grenadier") return "grenade-interact";
        if (s == "Sniper") return "sniper-crouch-precision";
        if (s == "JTAC" || s == "Radio") return "jtac-designate-interact";
        if (s == "Commando") return "commando-breach-interact";
        if (s == "Eclaireur") return "scout-crouch";
        return "rifle";
    }

    private float RoleSpeed()
    {
        string s = SpecialtyForSlot();
        if (s == "Commando") return 3.8f;
        if (s == "MachineGunner" || s == "AntiTank" || s == "AA")
            return 3.2f;
        if (s == "Sniper") return 3.4f;
        return 3.5f;
    }

    private int RoleExperience()
    {
        string s = SpecialtyForSlot();
        if (s == "Chef") return 5;
        if (s == "Fusilier" || s == "Eclaireur") return 1;
        return 3;
    }

    // Applique la configuration aux scripts présents sur ce membre.
    // Idempotent : réappliquer ne réinitialise ni santé, ni état de
    // secours, ni charges déjà consommées au-delà des réglages.
    public bool Apply()
    {
        squadTypeName = SquadTypeName();
        category = CategoryName();
        role = RoleForSlot();
        specialty = SpecialtyForSlot();
        catalogModelId = CatalogModelForSlot();
        animationProfile = AnimationProfileForSlot();
        targetSize = 6;
        buildingType = "Caserne";
        missingComponents = "";

        RTSUnitIdentity identity = GetComponent<RTSUnitIdentity>();
        if (identity == null)
            missingComponents += "RTSUnitIdentity ";
        else
        {
            identity.category = category;
            identity.SetRole(role);
        }

        RTSUnitSpecialty spec = GetComponent<RTSUnitSpecialty>();
        if (spec == null)
            missingComponents += "RTSUnitSpecialty ";
        else
        {
            spec.specialty = specialty;
            spec.skillLevel = specialty == "Fusilier" ? 2 : 3;
            spec.canHeal = medicEnabled && specialty == "Medic";
            spec.canRevive = medicEnabled && specialty == "Medic";
            spec.canDesignateTarget =
                specialty == "JTAC" || specialty == "Radio";
            spec.canBreach =
                specialty == "Grenadier" || specialty == "Commando";
            spec.canRally = specialty == "Chef";
            // Portage : rôles légers seulement, les armes lourdes
            // (MG/antichar/AA) et le sniper gardent leur poste.
            spec.canCarryWounded = carryEnabled
                && specialty != "MachineGunner"
                && specialty != "AntiTank"
                && specialty != "AA"
                && specialty != "Sniper";
        }

        RTSSoldierAI ai = GetComponent<RTSSoldierAI>();
        if (ai == null)
            missingComponents += "RTSSoldierAI ";
        else
        {
            ai.specialty = specialty;
            ai.isLeader = slotIndex == 1;
            ai.experience = RoleExperience();
            ai.baseSpeed = RoleSpeed() * speedFactor;
            ai.crouchParam = crouchParam;
            ai.interactParam = interactParam;
            ai.carrySpeedFactor = carrySpeedFactor;
            specialAbility = ai.SpecialAbilityForSpecialty();
            // Postes accroupis d'emblée : MG, antichar, sniper,
            // éclaireur (booléen Crouch existant, clip de la scène).
            bool crouchPost = specialty == "MachineGunner"
                || specialty == "AntiTank"
                || specialty == "Sniper"
                || specialty == "Eclaireur";
            ai.SetCrouched(crouchPost);
        }

        RTSUnitRescue rescue = GetComponent<RTSUnitRescue>();
        if (rescue == null)
            missingComponents += "RTSUnitRescue ";
        else if (rescueEnabled)
        {
            rescue.downedThreshold = downedThreshold;
            rescue.bleedOutTime = bleedOutTime;
            rescue.stabilizeTime = stabilizeTime;
            rescue.rescueRange = rescueRange;
            rescue.downedParam = downedParam;
            rescue.stabilizedParam = stabilizedParam;
        }

        RTSUnitCarry carry = GetComponent<RTSUnitCarry>();
        if (carry == null)
            missingComponents += "RTSUnitCarry ";
        else if (carryEnabled)
        {
            carry.pickupRange = pickupRange;
            carry.speedFactorWhileCarrying = carrySpeedFactor;
            carry.carryingParam = carryingParam;
            carry.carriedParam = carriedParam;
        }

        // Médecin : seul le slot 6 exige RTSMedic ; présent sur un
        // autre slot, il est configuré mais canHeal/canRevive
        // restent faux (capacité réservée au rôle).
        RTSMedic medic = GetComponent<RTSMedic>();
        if (medic == null && specialty == "Medic")
            missingComponents += "RTSMedic ";
        else if (medic != null && medicEnabled)
        {
            medic.healRange = healRange;
            medic.healPerSecond = healPerSecond;
            medic.medkitCharges = medkitCharges;
            medic.reviveHealthPercent = reviveHealthPercent;
            medic.reviveTime = reviveTime;
            medic.healingParam = healingParam;
        }

        configured = missingComponents == "";
        appliedCount++;
        return configured;
    }
}
