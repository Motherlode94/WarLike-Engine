// GP.02 optional game component. World rectangle selection and clickable rally markers only; 3D screen projection and arbitrary ground orders pending.
using UnityEngine;
public class RTSClickableRally : MonoBehaviour {
 public GameObject commandManager;
 // Attach to an author-placed clickable destination with a collider.
 void OnMouseDown(){
  if(commandManager == null) return;
  RTSGroupOrders orders = commandManager.GetComponent<RTSGroupOrders>();
  if(orders != null) orders.MoveSelected(transform.position);
 }
}
