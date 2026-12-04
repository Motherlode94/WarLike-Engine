using UnityEngine;
using UnityEngine.AI;
public class RTSUnitOrders : MonoBehaviour {
 public bool selected;
 public GameObject selectionIndicator;
 private NavMeshAgent agent;
 void Awake(){ agent = GetComponent<NavMeshAgent>(); }
 public void SetSelected(bool value){
  selected = value;
  if(selectionIndicator != null) selectionIndicator.SetActive(value);
 }
 public bool MoveTo(Vector3 destination){
  if(!selected || agent == null) return false;
  return agent.SetDestination(destination);
 }
 public void StopOrder(){
  if(selected && agent != null) agent.ResetPath();
 }
 void OnMouseDown(){ SetSelected(!selected); }
}
