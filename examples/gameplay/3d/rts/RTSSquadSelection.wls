using UnityEngine;
public class RTSSquadSelection : MonoBehaviour {
 public string squadTag = "SquadAlpha";
 public int selectedCount;
 public void SelectSquad(bool value){
  selectedCount = 0;
  GameObject[] members = GameObject.FindGameObjectsWithTag(squadTag);
  foreach(GameObject member in members){
   RTSUnitOrders orders = member.GetComponent<RTSUnitOrders>();
   if(orders != null){ orders.SetSelected(value); if(value) selectedCount++; }
  }
 }
}