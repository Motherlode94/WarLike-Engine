using UnityEngine;
public class PlatformerJump : MonoBehaviour {
 [Header("Jump")] [Min(0)] public float jumpSpeed = 7f;
 [Range(1, 3)] public int maxJumps = 2;
 [Range(0f, 0.3f)] public float coyoteTime = 0.1f;
 [Range(0f, 0.3f)] public float jumpBuffer = 0.12f;
 [Min(0)] public float groundProbeDistance = 0.55f;
 public int groundMask = -1;
 public KeyCode jumpKey = KeyCode.Space;
 private Rigidbody2D rb;
 private float grace;
 private float buffer;
 private int usedJumps;
 private bool hasLeftGround = true;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); }
 void Update(){
  bool grounded = Physics2D.Raycast(transform.position, Vector2.down, groundProbeDistance, groundMask) && rb.velocity.y <= 0f;
  bool pressed = Input.GetKeyDown(jumpKey);
  if(!grounded) hasLeftGround = true;
  if(grounded && hasLeftGround){
   usedJumps = 0;
   grace = coyoteTime;
   hasLeftGround = false;
  }
  if(grounded && usedJumps == 0) grace = coyoteTime;
  else grace = Mathf.Max(0f, grace - Time.deltaTime);
  if(!grounded && grace <= 0f && usedJumps == 0) usedJumps = 1;
  if(pressed) buffer = jumpBuffer;
  bool requested = pressed || buffer > 0f;
  if(requested && ((usedJumps == 0 && (grounded || grace > 0f)) || (!grounded && usedJumps > 0 && usedJumps < maxJumps))){
   rb.velocity = new Vector2(rb.velocity.x, jumpSpeed);
   usedJumps++;
   grace = 0f;
   buffer = 0f;
   hasLeftGround = true;
  } else {
   buffer = Mathf.Max(0f, buffer - Time.deltaTime);
  }
 }
}
