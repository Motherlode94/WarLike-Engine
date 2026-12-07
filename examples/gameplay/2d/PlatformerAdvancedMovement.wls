// GP.17 Replace PlatformerMovement with AdvancedMovement; retain existing PlatformerJump (already supports double jump, coyote time and buffer). Configure AZERTY left=Q. Do not combine with native controller. Facing adapter requires Dashing Animator parameter. No scene changes.
using UnityEngine;
public class PlatformerAdvancedMovement : MonoBehaviour {
 [Min(0)] public float walkSpeed = 4f;
 [Min(0)] public float runSpeed = 7f;
 [Min(0)] public float acceleration = 30f;
 [Min(0)] public float deceleration = 40f;
 [Min(0)] public float dashSpeed = 12f;
 [Min(0.01f)] public float dashDuration = 0.15f;
 [Min(0)] public float dashCooldown = 0.8f;
 public KeyCode left = KeyCode.A;
 public KeyCode right = KeyCode.D;
 public KeyCode sprint = KeyCode.LeftShift;
 public KeyCode dash = KeyCode.E;
 public bool dashing;
 public float facing = 1f;
 private float remaining;
 private float cooldown;
 private Rigidbody2D rb;
 private PlatformerHealthCheckpoint health;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); health = GetComponent<PlatformerHealthCheckpoint>(); }
 void Update(){
  if(rb == null) return;
  if(health != null && health.defeated){ rb.velocity = new Vector2(0f,rb.velocity.y); return; }
  float dt = Time.deltaTime;
  cooldown = Mathf.Max(0f,cooldown-dt);
  float axis = 0f;
  if(Input.GetKey(left) || Input.GetKey(KeyCode.LeftArrow)) axis -= 1f;
  if(Input.GetKey(right) || Input.GetKey(KeyCode.RightArrow)) axis += 1f;
  if(!dashing && axis != 0f) facing = axis;
  if(!dashing && cooldown <= 0f && Input.GetKeyDown(dash)){
   remaining = Mathf.Max(0.01f,dashDuration); dashing = true;
  }
  if(dashing){
   rb.velocity = new Vector2(facing*dashSpeed,rb.velocity.y);
   remaining -= dt;
   if(remaining <= 0f){ dashing = false; cooldown = Mathf.Max(0f,dashCooldown); }
   return;
  }
  float desired = axis*(Input.GetKey(sprint) ? runSpeed : walkSpeed);
  float rate = axis == 0f ? deceleration : acceleration;
  rb.velocity = new Vector2(Mathf.MoveTowards(rb.velocity.x,desired,Mathf.Max(0f,rate)*dt),rb.velocity.y);
 }
}
