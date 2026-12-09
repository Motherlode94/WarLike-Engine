using UnityEngine;
public class RTSObjectiveZone : MonoBehaviour {
 public string friendlyTag = "RTSUnit";
 public string enemyTag = "EnemyUnit";
 [Min(0.1f)] public float radius = 4f;
 [Min(0.1f)] public float captureSeconds = 5f;
 public int friendlyCount;
 public int enemyCount;
 public float progress;
 public bool captured;
 int CountNear(string group){
  int count = 0;
  GameObject[] units = GameObject.FindGameObjectsWithTag(group);
  foreach(GameObject unit in units){
   if(Vector3.Distance(unit.transform.position,transform.position) <= radius) count++;
  }
  return count;
 }
 void Update(){
  if(captured) return;
  friendlyCount = CountNear(friendlyTag);
  enemyCount = CountNear(enemyTag);
  if(friendlyCount > 0 && enemyCount == 0) progress = Mathf.Min(1f,progress+Time.deltaTime/Mathf.Max(0.1f,captureSeconds));
  else if(friendlyCount == 0) progress = Mathf.Max(0f,progress-Time.deltaTime/Mathf.Max(0.1f,captureSeconds));
  if(progress >= 1f) captured = true;
 }
}