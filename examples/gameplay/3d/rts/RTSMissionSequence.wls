// GP.11 One to three authored objective stages, each with a separate tag, capture count and optional timer. No campaign persistence or scene transitions. Stage objects must remain active and not be shared between slots.
using UnityEngine;
public class RTSMissionSequence : MonoBehaviour {
 public GameObject firstStage;
 public GameObject secondStage;
 public GameObject thirdStage;
 public int currentStage;
 public bool won;
 public bool lost;
 void Start(){
  currentStage = 1;
  BeginStage(firstStage);
 }
 void BeginStage(GameObject stageObject){
  if(stageObject == null){ lost = true; return; }
  RTSMissionStage stage = stageObject.GetComponent<RTSMissionStage>();
  if(stage == null){ lost = true; return; }
  stage.Begin();
 }
 void Update(){
  if(won || lost) return;
  GameObject current = firstStage;
  if(currentStage == 2) current = secondStage;
  if(currentStage == 3) current = thirdStage;
  if(current == null){ lost = true; return; }
  RTSMissionStage stage = current.GetComponent<RTSMissionStage>();
  if(stage == null || stage.failed){ lost = true; return; }
  if(!stage.completed) return;
  if(currentStage == 1 && secondStage != null){ currentStage = 2; BeginStage(secondStage); }
  else if(currentStage < 3 && thirdStage != null){ currentStage = 3; BeginStage(thirdStage); }
  else won = true;
 }
}
