// Optional example component (not engine code): hit points for any GameObject, 2D or 3D.
// Other scripts call TakeDamage / Heal on it (GetComponent<Health>() or SendMessage("TakeDamage", 10)).
using UnityEngine;
public class Health : MonoBehaviour {
 [Min(1)] public int maxHealth = 100;
 public int health;
 public bool dead;
 [Tooltip("Shown when this object dies (optional).")] public GameObject deathEffect;
 public bool destroyOnDeath = true;
 void Start(){ health = Mathf.Max(1,maxHealth); }
 public void TakeDamage(int amount){
  if(dead || amount <= 0) return;
  health = Mathf.Max(0,health-amount);
  if(health == 0) Die();
 }
 public void Heal(int amount){ if(!dead && amount > 0) health = Mathf.Min(maxHealth,health+amount); }
 void Die(){
  dead = true;
  if(deathEffect != null) deathEffect.SetActive(true);
  if(destroyOnDeath) Destroy(gameObject); else gameObject.SetActive(false);
 }
}
