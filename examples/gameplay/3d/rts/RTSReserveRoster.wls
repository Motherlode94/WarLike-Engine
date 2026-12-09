// GP.09 Read-only roster counts and a label/deploy action for author-created reserve cards; no deck-builder screen, automatic spawning or card persistence.
using UnityEngine;
public class RTSReserveRoster : MonoBehaviour {
 public string cardTag = "ReserveCard";
 public int available;
 public int deployed;
 public int totalCost;
 void Update(){
  available = 0; deployed = 0; totalCost = 0;
  GameObject[] cards = GameObject.FindGameObjectsWithTag(cardTag);
  foreach(GameObject card in cards){
   RTSReserveCard reserve = card.GetComponent<RTSReserveCard>();
   if(reserve != null){
    if(reserve.deployed) deployed++;
    else { available++; totalCost += Mathf.Max(0,reserve.cost); }
   }
  }
 }
}
