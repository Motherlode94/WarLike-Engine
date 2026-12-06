using UnityEngine;
public class RTSWaypointCommand : MonoBehaviour {
 public GameObject groupController;
 public GameObject rallyPoint;
 public KeyCode selectAllKey = KeyCode.T;
 public KeyCode moveKey = KeyCode.G;
 public KeyCode stopKey = KeyCode.H;
 public int accepted;
 void Update(){
  if(groupController == null) return;
  RTSGroupOrders orders = groupController.GetComponent<RTSGroupOrders>();
  if(orders == null) return;
  if(Input.GetKeyDown(selectAllKey)) orders.SelectAll(true);
  if(Input.GetKeyDown(moveKey) && rallyPoint != null){ orders.MoveSelected(rallyPoint.transform.position); accepted = orders.accepted; }
  if(Input.GetKeyDown(stopKey)) orders.StopSelected();
 }
}