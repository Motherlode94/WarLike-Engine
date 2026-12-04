using UnityEngine;
public class RTSGroupOrders : MonoBehaviour {
 public string unitTag = "RTSUnit";
 [Min(0.1f)] public float spacing = 2f;
 [Min(1)] public int columns = 4;
 public int accepted;
 public void SelectAll(bool value){
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  foreach(GameObject unit in units){
   RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
   if(orders != null) orders.SetSelected(value);
  }
 }
 public void MoveSelected(Vector3 center){
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  int count = 0;
  foreach(GameObject unit in units){
   RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
   if(orders != null && orders.selected) count++;
  }
  int width = Mathf.Max(1,columns);
  int index = 0;
  accepted = 0;
  foreach(GameObject unit in units){
   RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
   if(orders != null && orders.selected){
    int row = Mathf.FloorToInt(index / (float)width);
    int col = index % width;
    int rowCount = Mathf.Min(width,count-row*width);
    Vector3 offset = new Vector3((col-(rowCount-1)*0.5f)*spacing,0f,-row*spacing);
    if(orders.MoveTo(center+offset)) accepted++;
    index++;
   }
  }
 }
 public void StopSelected(){
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  foreach(GameObject unit in units){
   RTSUnitOrders orders = unit.GetComponent<RTSUnitOrders>();
   if(orders != null) orders.StopOrder();
  }
 }
}
