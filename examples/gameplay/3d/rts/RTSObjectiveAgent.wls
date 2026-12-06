// GP.07 Optional waypoint-following NPC components for authored game objectives; no autonomous combat, threat assessment or formation AI. Avoid using automatic and manual orders on the same unit simultaneously.
using UnityEngine;
using UnityEngine.AI;
public class RTSObjectiveAgent : MonoBehaviour {
 public GameObject destination;
 public bool automatic = false;
 [Min(0.1f)] public float refreshSeconds = 1f;
 public bool accepted;
 private float timer;
 private NavMeshAgent agent;
 void Awake(){ agent = GetComponent<NavMeshAgent>(); }
 void Update(){
  if(!automatic || agent == null || destination == null || !destination.activeInHierarchy) return;
  timer -= Time.deltaTime;
  if(timer > 0f) return;
  timer = Mathf.Max(0.1f,refreshSeconds);
  accepted = agent.SetDestination(destination.transform.position);
 }
 public void SetObjective(GameObject value){ destination = value; timer = 0f; }
 public void Pause(){ automatic = false; if(agent != null) agent.ResetPath(); }
}
