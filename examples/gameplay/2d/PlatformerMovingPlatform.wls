// GP.20 Moving platform requires kinematic Rigidbody2D and collider, author-placed endpoints; use tested native rider transport, not a second motion controller. Timed trap requires separate Hazard-tagged collider and warning visual, switch requires independent gate and Player tag. No authored scene. Actual rider transport and trigger behavior require browser validation.
using UnityEngine;
public class PlatformerMovingPlatform : MonoBehaviour {
 public GameObject pointA;
 public GameObject pointB;
 [Min(0)] public float speed = 2f;
 [Min(0)] public float pauseSeconds = 0.3f;
 public bool towardB = true;
 private float wait;
 void Update(){
  if(pointA == null || pointB == null) return;
  if(wait > 0f){ wait -= Time.deltaTime; return; }
  Vector3 goal = towardB ? pointB.transform.position : pointA.transform.position;
  // Bind the legacy transform read to an explicit vector for WarScript type checking.
  Vector3 currentPosition = transform.position;
  Vector3 delta = goal - currentPosition;
  float step = Mathf.Max(0f,speed)*Time.deltaTime;
  if(delta.magnitude <= step || delta.magnitude < 0.001f){
   transform.position = goal; towardB = !towardB; wait = Mathf.Max(0f,pauseSeconds);
  } else transform.position = currentPosition + delta.normalized * step;
 }
}
