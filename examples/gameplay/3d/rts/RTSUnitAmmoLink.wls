// RTSUnitAmmoLink — munitions réelles pour une unité RTS.
//
// Script de jeu réutilisable, à attacher à chaque unité à côté de
// RTSUnitCombat et RTSUnitAmmo. Le combat reste hitscan et inchangé :
// ce lien observe les tirs réellement partis (RTSUnitCombat.shotsFired),
// consomme une munition par tir dans RTSUnitAmmo (la valeur lue par le
// HUD), puis recharge le chargeur depuis une réserve finie réglable
// dans l'Inspector. Chargeur et réserve vides : les dégâts du combat
// tombent à zéro (tir à blanc) jusqu'à un ravitaillement réel, par
// exemple RTSResupplyZone au dépôt, qui remplit à nouveau le chargeur.
//
// Tous les réglages sont des champs publics Inspector ; aucune valeur
// n'est propre à une scène. La capacité du chargeur se règle sur
// RTSUnitAmmo.capacity, par rôle d'unité.
using UnityEngine;

public class RTSUnitAmmoLink : MonoBehaviour
{
    [Header("Munitions")]
    [Tooltip("Chargeurs de réserve au départ (hors chargeur engagé).")]
    [Min(0)] public int reserveMagazines = 4;
    [Tooltip("Durée de rechargement du chargeur (s).")]
    [Min(0.1f)] public float reloadSeconds = 2.5f;

    [Header("État (lecture)")]
    public bool reloading = false;
    public bool outOfAmmo = false;
    public int reloads = 0;

    private RTSUnitCombat combat;
    private RTSUnitAmmo ammo;
    private RTSUnitAnimation unitAnimation;
    private int lastShots = 0;
    private float baseDamage = 0f;
    private float reloadTimer = 0f;

    void Start()
    {
        combat = GetComponent<RTSUnitCombat>();
        ammo = GetComponent<RTSUnitAmmo>();
        unitAnimation = GetComponent<RTSUnitAnimation>();
        if (combat != null)
        {
            baseDamage = combat.attackDamage;
            lastShots = combat.shotsFired;
        }
    }

    void Update()
    {
        if (combat == null || ammo == null)
            return;
        int fired = combat.shotsFired - lastShots;
        if (fired > 0)
        {
            lastShots = combat.shotsFired;
            for (int i = 0; i < fired; i++)
                ammo.Consume(1);
        }
        if (reloading)
        {
            reloadTimer -= Time.deltaTime;
            if (reloadTimer <= 0f)
            {
                reloading = false;
                ammo.Refill(ammo.capacity);
                combat.attackDamage = baseDamage;
                outOfAmmo = false;
                reloads++;
            }
            return;
        }
        if (ammo.rounds > 0)
        {
            if (outOfAmmo)
            {
                // Ravitaillé de l'extérieur (zone de dépôt) : le tir
                // redevient réel.
                outOfAmmo = false;
                combat.attackDamage = baseDamage;
            }
            return;
        }
        // Chargeur vide.
        combat.attackDamage = 0f;
        if (reserveMagazines > 0)
        {
            reserveMagazines--;
            reloading = true;
            reloadTimer = reloadSeconds;
            if (unitAnimation != null)
                unitAnimation.Reload();
        }
        else
        {
            outOfAmmo = true;
        }
    }
}
