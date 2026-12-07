// GP.02 optional game component. World rectangle selection and clickable rally markers only; 3D screen projection and arbitrary ground orders pending.
using UnityEngine;
public class RTSWorldSelection : MonoBehaviour {
 public string unitTag = "RTSUnit";
 public int selectedCount;
 // World X/Z rectangle, supplied by the author UI. Does not project screen pixels.
 public void SelectRectangle(Vector3 a, Vector3 b, bool additive){
  selectedCount = 0;
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  foreach(GameObject unit in units){
   RTSUnitOrders order = unit.GetComponent<RTSUnitOrders>();
   if(order != null){
    Vector3 p = unit.transform.position;
    bool inside = p.x >= Mathf.Min(a.x,b.x) && p.x <= Mathf.Max(a.x,b.x) && p.z >= Mathf.Min(a.z,b.z) && p.z <= Mathf.Max(a.z,b.z);
    order.SetSelected(inside || (additive && order.selected));
    if(order.selected) selectedCount++;
   }
  }
 }
}
