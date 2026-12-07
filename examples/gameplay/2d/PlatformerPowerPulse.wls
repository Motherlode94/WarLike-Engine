// GP.19 Fictional 2D power pulse and enemy health; tags filter eligible objects, Damage callback also compatible with GP.18 boss. No projectiles, hitbox animation event timing or occlusion. Declare Power trigger.
using UnityEngine;
public class PlatformerPowerPulse : MonoBehaviour {
 public KeyCode powerKey = KeyCode.R;
 public string targetTag = "Enemy";
 [Min(0)] public float radius = 1.5f;
 [Min(1)] public int damage = 1;
 [Min(0.1f)] public float cooldownSeconds = 1f;
 public float cooldown;
 public int hits;
 private Animator animator;
 private PlatformerHealthCheckpoint health;
 void Awake(){ animator = GetComponent<Animator>(); health = GetComponent<PlatformerHealthCheckpoint>(); }
 void Update(){
  cooldown = Mathf.Max(0f,cooldown-Time.deltaTime);
  if(Input.GetKeyDown(powerKey)) UsePower();
 }
 public void UsePower(){
  if(cooldown > 0f || (health != null && health.defeated)) return;
  cooldown = Mathf.Max(0.1f,cooldownSeconds); hits = 0;
  GameObject[] enemies = GameObject.FindGameObjectsWithTag(targetTag);
  foreach(GameObject enemy in enemies){
   if(enemy != gameObject && enemy.activeInHierarchy && Vector3.Distance(enemy.transform.position,transform.position) <= radius){
    enemy.SendMessage("Damage",damage); hits++;
   }
  }
  if(animator != null) animator.SetTrigger("Power");
 }
}
