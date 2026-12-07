using UnityEngine;
public class PlatformerMission : MonoBehaviour {
 [Min(1)] public int requiredCollectibles = 5;
 public int collected;
 public bool completed;
 public bool failed;
 public void Collect(){ if(!completed && !failed) collected++; }
 public void Finish(){ if(!failed && collected >= requiredCollectibles) completed = true; }
 public void Fail(){ if(!completed) failed = true; }
}