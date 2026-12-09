// GP.03 optional game component. Abstract game health and morale; cover is an author-supplied coefficient, not automatic obstacle analysis. Defeat visual should be an independent object.
using UnityEngine;
public class RTSMoraleCover : MonoBehaviour {
 public float morale = 100f;
 [Range(0f,1f)] public float cover = 0f;
 [Min(0)] public float recoveryPerSecond = 4f;
 public bool suppressed;
 public void SetCover(float value){ cover = Mathf.Clamp(value,0f,1f); }
 public void ApplyStress(float value){ morale = Mathf.Clamp(morale-Mathf.Max(0f,value)*(1f-cover),0f,100f); }
 void Update(){
  morale = Mathf.Min(100f,morale+recoveryPerSecond*Time.deltaTime);
  if(morale <= 25f) suppressed = true;
  if(morale >= 50f) suppressed = false;
 }
}
