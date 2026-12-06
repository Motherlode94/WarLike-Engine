// GP.05 optional game component. One explicit seat per component; no path-to-boarding, clearance query, vehicle destruction handling or multiple-seat allocator. Bind existing NavMeshAgent and Animator.
using UnityEngine;
public class RTSTransportSeat : MonoBehaviour {
 public GameObject passenger;
 public GameObject exitPoint;
 public bool occupied;
 public bool Board(GameObject unit){
  if(occupied || unit == null || exitPoint == null || unit == gameObject || !unit.activeInHierarchy) return false;
  passenger = unit;
  passenger.SetActive(false);
  occupied = true;
  return true;
 }
 public bool Disembark(){
  if(!occupied || passenger == null || exitPoint == null) return false;
  passenger.transform.position = exitPoint.transform.position;
  passenger.SetActive(true);
  passenger = null;
  occupied = false;
  return true;
 }
}
