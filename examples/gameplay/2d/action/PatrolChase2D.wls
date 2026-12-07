// Optional example (2D side view or top-down): walks between two points, chases the target when it comes
// close, and hurts it on contact at a fixed rate. Needs a Rigidbody 2D; the target is tagged « Player ».
using UnityEngine;
public class PatrolChase2D : MonoBehaviour {
 public GameObject pointA;
 public GameObject pointB;
 [Min(0)] public float patrolSpeed = 1.5f;
 [Min(0)] public float chaseSpeed = 3f;
 [Min(0)] public float sightRange = 4f;
 [Min(0)] public int touchDamage = 10;
 [Min(0)] public float hitInterval = 1f;
 public bool sideView = true;
 private bool towardsB = true;
 private GameObject target;
 private float hitCooldown;
 private Rigidbody2D rb;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); }
 void Start(){ target = GameObject.FindWithTag("Player"); }
 void Update(){
  hitCooldown -= Time.deltaTime;
  Vector3 goal = transform.position;
  float speed = patrolSpeed;
  if(target != null && Vector3.Distance(transform.position,target.transform.position) <= sightRange){ goal = target.transform.position; speed = chaseSpeed; }
  else if(pointA != null && pointB != null){
   goal = towardsB ? pointB.transform.position : pointA.transform.position;
   if(Vector3.Distance(transform.position,goal) < 0.2f) towardsB = !towardsB;
  }
  Vector2 delta = new Vector2(goal.x - transform.position.x, sideView ? 0f : goal.y - transform.position.y);
  Vector2 move = delta.magnitude > 0.05f ? delta.normalized * speed : new Vector2(0f,0f);
  rb.velocity = new Vector2(move.x, sideView ? rb.velocity.y : move.y);
 }
 void OnCollisionStay2D(Collision2D collision){
  if(hitCooldown > 0f || !collision.gameObject.CompareTag("Player")) return;
  Health health = collision.gameObject.GetComponent<Health>();
  if(health != null){ health.TakeDamage(touchDamage); hitCooldown = hitInterval; }
 }
}
