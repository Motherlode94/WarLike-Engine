// GP.07 Optional waypoint-following NPC components for authored game objectives; no autonomous combat, threat assessment or formation AI. Avoid using automatic and manual orders on the same unit simultaneously.
using UnityEngine;
public class RTSSquadObjective : MonoBehaviour {
 public string squadTag = "SquadAlpha";
 public GameObject objective;
 public int assigned;
 public void Assign(){
  assigned = 0;
  if(objective == null) return;
  GameObject[] members = GameObject.FindGameObjectsWithTag(squadTag);
  foreach(GameObject member in members){
   RTSObjectiveAgent agent = member.GetComponent<RTSObjectiveAgent>();
   if(agent != null){ agent.SetObjective(objective); agent.automatic = true; assigned++; }
  }
 }
 public void Pause(){
  GameObject[] members = GameObject.FindGameObjectsWithTag(squadTag);
  foreach(GameObject member in members){
   RTSObjectiveAgent agent = member.GetComponent<RTSObjectiveAgent>();
   if(agent != null) agent.Pause();
  }
 }
}
