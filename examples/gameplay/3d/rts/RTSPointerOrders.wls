// Optional game script: attach to the same manager as RTSGroupOrders.
// Put walkable ground colliders on the configured layer, not the units.
// Keep RTSUnitOrders on each unit; no fixed RallyPoint is needed.
using UnityEngine;
public class RTSPointerOrders : MonoBehaviour {
 public string groundLayer = "Ground";
 public float maxDistance = 1000f;
 public Vector3 lastDestination;
 public bool lastHit;
 private RTSGroupOrders orders;
 void Awake(){ orders = GetComponent<RTSGroupOrders>(); }
 void Update(){
  if(!Input.GetMouseButtonDown(1)) return;
  lastHit = false;
  if(orders == null || Camera.main == null) return;
  int mask = LayerMask.GetMask(groundLayer);
  if(mask == 0) return;
  Ray ray = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(ray, out RaycastHit hit, maxDistance, mask)){
   lastDestination = hit.point;
   lastHit = true;
   orders.MoveSelected(lastDestination);
  }
 }
}
