// GP.18 Patrol between two author markers using a dynamic Rigidbody2D; no automatic edge detection. Boss health and phase data expose Phase/Defeated animator parameters; actual phase-specific attacks and animations are authored separately.
using UnityEngine;
public class PlatformerEnemyPatrol : MonoBehaviour {
 public GameObject pointA;
 public GameObject pointB;
 [Min(0)] public float speed = 2f;
 [Min(0)] public float arrivalDistance = 0.1f;
 public bool towardB = true;
 private Rigidbody2D rb;
 private SpriteRenderer sprite;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); sprite = GetComponent<SpriteRenderer>(); }
 void Update(){
  if(rb == null || pointA == null || pointB == null) return;
  float goal = towardB ? pointB.transform.position.x : pointA.transform.position.x;
  float delta = goal-transform.position.x;
  if(Mathf.Abs(delta) <= arrivalDistance){ towardB = !towardB; rb.velocity = new Vector2(0f,rb.velocity.y); return; }
  float v = Mathf.Sign(delta)*Mathf.Min(speed,Mathf.Abs(delta)/Mathf.Max(0.001f,Time.deltaTime));
  rb.velocity = new Vector2(v,rb.velocity.y);
  if(sprite != null) sprite.flipX = v < 0f;
 }
}
