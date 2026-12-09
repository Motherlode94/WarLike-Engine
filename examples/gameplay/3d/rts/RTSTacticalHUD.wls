// GP.10 Text HUD adapter and normalized map-coordinate data for author-created markers. No minimap renderer, input projection, fog-of-war, or UI scene.
using UnityEngine;
using UnityEngine.UI;
public class RTSTacticalHUD : MonoBehaviour {
 public GameObject commandManager;
 public GameObject missionManager;
 public string unitTag = "RTSUnit";
 private Text label;
 void Awake(){ label = GetComponent<Text>(); }
 void Update(){
  if(label == null) return;
  int selected = 0;
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  foreach(GameObject unit in units){
   RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
   if(orders != null && orders.selected) selected++;
  }
  string status = "Selected: " + selected;
  if(commandManager != null){
   RTSCommandPoints economy = commandManager.GetComponent<RTSCommandPoints>();
   if(economy != null) status += " | Points: " + economy.points;
  }
  if(missionManager != null){
   RTSMatchObjectives mission = missionManager.GetComponent<RTSMatchObjectives>();
   if(mission != null) status += " | Sectors: " + mission.capturedSectors + "/" + mission.requiredSectors;
  }
  label.text = status;
 }
}
