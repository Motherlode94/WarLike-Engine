// GP.05 optional game component. One explicit seat per component; no path-to-boarding, clearance query, vehicle destruction handling or multiple-seat allocator. Bind existing NavMeshAgent and Animator.
using UnityEngine;
using UnityEngine.AI;
public class RTSVehicleAnimator : MonoBehaviour {
 public string speedParameter = "Speed";
 private Animator animator;
 private NavMeshAgent agent;
 void Start(){ animator = GetComponent<Animator>(); agent = GetComponent<NavMeshAgent>(); }
 void LateUpdate(){
  if(animator != null && agent != null) animator.SetFloat(speedParameter,agent.velocity.magnitude);
 }
}
