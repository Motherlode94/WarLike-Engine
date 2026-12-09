// GP.11 One to three authored objective stages, each with a separate tag, capture count and optional timer. No campaign persistence or scene transitions. Stage objects must remain active and not be shared between slots.
using UnityEngine;
public class RTSMissionStage : MonoBehaviour {
 public string objectiveTag = "Objective";
 [Min(1)] public int required = 1;
 [Min(0)] public float timeLimit = 0f;
 public bool running;
 public bool completed;
 public bool failed;
 public int captured;
 public float elapsed;
 public void Begin(){
  if(completed || failed) return;
  running = true;
 }
 void Update(){
  if(!running || completed || failed) return;
  elapsed += Time.deltaTime;
  captured = 0;
  GameObject[] zones = GameObject.FindGameObjectsWithTag(objectiveTag);
  foreach(GameObject zone in zones){
   RTSObjectiveZone objective = zone.GetComponent<RTSObjectiveZone>();
   if(objective != null && objective.captured) captured++;
  }
  if(captured >= required){ completed = true; running = false; }
  else if(timeLimit > 0f && elapsed >= timeLimit){ failed = true; running = false; }
 }
}
