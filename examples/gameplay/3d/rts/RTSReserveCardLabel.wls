// GP.09 Read-only roster counts and a label/deploy action for author-created reserve cards; no deck-builder screen, automatic spawning or card persistence.
using UnityEngine;
using UnityEngine.UI;
public class RTSReserveCardLabel : MonoBehaviour {
 public GameObject card;
 private Text label;
 void Awake(){ label = GetComponent<Text>(); }
 void Update(){
  if(label == null || card == null) return;
  RTSReserveCard reserve = card.GetComponent<RTSReserveCard>();
  if(reserve == null) return;
  if(reserve.deployed) label.text = "Deployed";
  else label.text = card.name + " : " + reserve.cost;
 }
 public void Deploy(){
  if(card == null) return;
  RTSReserveCard reserve = card.GetComponent<RTSReserveCard>();
  if(reserve != null) reserve.RequestDeployment();
 }
}
