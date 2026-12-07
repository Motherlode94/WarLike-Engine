// Optional example (3D action / survival / RPG): stays at its post until the player comes into sight, then
// follows it on the NavMesh and attacks at close range at a fixed rate; returns to its post when it loses it.
// Needs a NavMeshAgent; the player is tagged « Player » and carries Health.
using UnityEngine;
public class EnemyChase3D : MonoBehaviour {
 [Min(0)] public float sightRange = 12f;
 [Min(0)] public float attackRange = 1.6f;
 [Min(0)] public int attackDamage = 10;
 [Min(0)] public float attackInterval = 1.2f;
 private NavMeshAgent agent;
 private GameObject player;
 private Vector3 post;
 private float attackCooldown;
 void Awake(){ agent = GetComponent<NavMeshAgent>(); }
 void Start(){ player = GameObject.FindWithTag("Player"); post = transform.position; }
 void Update(){
  attackCooldown -= Time.deltaTime;
  if(player == null){ agent.SetDestination(post); return; }
  float distance = Vector3.Distance(transform.position,player.transform.position);
  if(distance > sightRange){ agent.SetDestination(post); return; }
  if(distance > attackRange){ agent.SetDestination(player.transform.position); return; }
  agent.SetDestination(transform.position);
  transform.LookAt(new Vector3(player.transform.position.x,transform.position.y,player.transform.position.z));
  if(attackCooldown <= 0f){
   Health health = player.GetComponent<Health>();
   if(health != null) health.TakeDamage(attackDamage);
   attackCooldown = attackInterval;
  }
 }
}
