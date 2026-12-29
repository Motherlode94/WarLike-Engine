// RTSLandingZone — zone d'atterrissage éditable avant Play.
//
// Script de jeu réutilisable : à attacher à une entité de scène
// statique (visible, sélectionnable, déplaçable dans l'Inspector),
// taguée comme le landingZoneTag du RTSHelicopterController
// ("LandingZone" par défaut). Un ordre de vol dont la destination
// tombe dans radius + zoneSnapRadius de la zone est aimanté sur son
// centre exact ; la validation du sol réel (pente, eau, obstacles)
// s'applique toujours — une zone posée dans la rivière ou sur un
// toit sera refusée comme n'importe quelle destination. Aucun décor
// n'est créé ici : la zone vit dans la scène.
using UnityEngine;

public class RTSLandingZone : MonoBehaviour
{
    [Header("Landing zone")]
    public string zoneName = "Zone d'atterrissage";
    [Min(1f)] public float radius = 9f;
    public bool active = true;

    [Header("Status")]
    public int lastUsed = 0;
}
