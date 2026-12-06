using UnityEngine;
public class PlatformerCollectibles : MonoBehaviour {
 public GameObject missionObject;
 void OnTriggerEnter2D(Collider2D other){
  if(missionObject == null) return;
  PlatformerMission mission = missionObject.GetComponent<PlatformerMission>();
  if(mission == null || mission.completed || mission.failed) return;
  if(other.CompareTag("Coin")){ mission.Collect(); Destroy(other.gameObject); }
  if(other.CompareTag("Finish")) mission.Finish();
 }
}