using UnityEngine;
using UnityEngine.UI;
public class PlatformerMissionHUD : MonoBehaviour {
 public GameObject missionObject;
 private Text label;
 void Awake(){ label = GetComponent<Text>(); }
 void Update(){
  if(label == null || missionObject == null) return;
  PlatformerMission mission = missionObject.GetComponent<PlatformerMission>();
  if(mission == null) return;
  if(mission.failed) label.text = "Mission failed";
  else if(mission.completed) label.text = "Mission complete";
  else label.text = "Collectibles: " + mission.collected + "/" + mission.requiredCollectibles;
 }
}