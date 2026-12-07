// GP.20 Moving platform requires kinematic Rigidbody2D and collider, author-placed endpoints; use tested native rider transport, not a second motion controller. Timed trap requires separate Hazard-tagged collider and warning visual, switch requires independent gate and Player tag. No authored scene. Actual rider transport and trigger behavior require browser validation.
using UnityEngine;
public class PlatformerSwitch : MonoBehaviour {
 public GameObject gate;
 public string playerTag = "Player";
 public bool activated;
 public bool reusable;
 void OnTriggerEnter2D(Collider2D other){
  if(gate == null || gate == gameObject || !other.CompareTag(playerTag)) return;
  if(activated && !reusable) return;
  activated = !activated;
  gate.SetActive(!activated);
 }
}
