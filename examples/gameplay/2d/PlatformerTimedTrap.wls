// GP.20 Moving platform requires kinematic Rigidbody2D and collider, author-placed endpoints; use tested native rider transport, not a second motion controller. Timed trap requires separate Hazard-tagged collider and warning visual, switch requires independent gate and Player tag. No authored scene. Actual rider transport and trigger behavior require browser validation.
using UnityEngine;
public class PlatformerTimedTrap : MonoBehaviour {
 public GameObject warningVisual;
 public GameObject hazardObject;
 [Min(0.1f)] public float safeSeconds = 2f;
 [Min(0.1f)] public float warningSeconds = 0.5f;
 [Min(0.1f)] public float activeSeconds = 1f;
 public int phase;
 private float elapsed;
 void Update(){
  elapsed += Time.deltaTime;
  float duration = safeSeconds;
  if(phase == 1) duration = warningSeconds;
  if(phase == 2) duration = activeSeconds;
  if(elapsed >= Mathf.Max(0.1f,duration)){ elapsed = 0f; phase = (phase+1)%3; }
  if(warningVisual != null && warningVisual != gameObject) warningVisual.SetActive(phase == 1);
  if(hazardObject != null && hazardObject != gameObject) hazardObject.SetActive(phase == 2);
 }
}
