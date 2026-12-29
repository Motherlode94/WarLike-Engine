// RTSSquadCards — pool de cartes de sélection d'escouades (HUD Canvas).
//
// Les cartes vivent dans la scène, visibles et modifiables avant Play
// (décision Hardi : aucun HUD créé au lancement) : un panneau Canvas
// avec poolSize cartes (bouton + barre de santé), chacune lisant les
// variables squadCard<slot>Label / squadCard<slot>Health publiées par
// RTSSquad. Ce composant, attaché au panneau, alloue les emplacements
// aux escouades produites (AllocateCardSlot, -1 quand le pool est
// plein : l'escouade existe et reste sélectionnable au clic, seule
// sa carte manque — agrandir le pool dans la scène pour en montrer
// plus), route le clic carte vers l'escouade de l'emplacement
// (SelectCard, branché en onClick natif avec l'argument slot) et
// annule la dernière production d'escouade en file (bouton unique du
// panneau Production, lignes taguées productionTag).
using UnityEngine;

public class RTSSquadCards : MonoBehaviour
{
    [Header("Pool de cartes (scène)")]
    [Tooltip("Nombre de cartes présentes dans le panneau Canvas.")]
    [Min(1)] public int poolSize = 8;
    [Tooltip("Premier emplacement libre (les escouades en scène occupent les premiers).")]
    [Min(0)] public int nextSlot = 0;
    [Tooltip("Tag des ancres d'escouade cherchées pour le clic carte.")]
    public string squadTag = "RTSSquad";
    [Tooltip("Tag des lignes de production d'escouade annulables.")]
    public string productionTag = "SquadProduction";

    [Header("État (lecture)")]
    public int allocatedSlots = 0;
    public string lastSelectedKey = "";

    // Réserve un emplacement de carte, -1 si le pool est plein.
    public int AllocateCardSlot()
    {
        if (nextSlot >= poolSize)
            return -1;
        int slot = nextSlot;
        nextSlot++;
        allocatedSlots++;
        return slot;
    }

    // Clic carte : sélectionne l'escouade entière de l'emplacement.
    public void SelectCard(int slot)
    {
        GameObject[] anchors = GameObject.FindGameObjectsWithTag(squadTag);
        foreach (GameObject anchor in anchors)
        {
            RTSSquad squad = anchor.GetComponent<RTSSquad>();
            if (squad != null && squad.cardSlot == slot
                && squad.factionId == 0)
            {
                squad.SelectSquad();
                lastSelectedKey = squad.squadKey;
                return;
            }
        }
    }

    // Annule une production d'escouade en file (remboursement géré
    // par RTSBuildingProduction) : la première ligne taguée ayant
    // une file non vide.
    public bool CancelSquadProduction()
    {
        GameObject[] lines = GameObject.FindGameObjectsWithTag(productionTag);
        foreach (GameObject line in lines)
        {
            RTSBuildingProduction production =
                line.GetComponent<RTSBuildingProduction>();
            if (production != null && production.queued > 0)
                return production.CancelProduction();
        }
        return false;
    }
}
