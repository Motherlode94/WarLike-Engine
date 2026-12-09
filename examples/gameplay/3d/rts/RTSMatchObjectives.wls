using UnityEngine;
public class RTSMatchObjectives : MonoBehaviour {
 public string objectiveTag = "Objective";
 [Min(1)] public int requiredSectors = 2;
 [Min(0)] public float timeLimit = 300f;
 public float elapsed;
 public int capturedSectors;
 public bool won;
 public bool lost;
 void Update(){
  if(won || lost) return;
  elapsed += Time.deltaTime;
  capturedSectors = 0;
  GameObject[] objectives = GameObject.FindGameObjectsWithTag(objectiveTag);
  foreach(GameObject objective in objectives){
   RTSObjectiveZone zone = objective.GetComponent<RTSObjectiveZone>();
   if(zone != null && zone.captured) capturedSectors++;
  }
  if(capturedSectors >= requiredSectors) won = true;
  else if(timeLimit > 0f && elapsed >= timeLimit) lost = true;
 }
}