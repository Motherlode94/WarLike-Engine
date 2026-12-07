// GP.19 Fictional 2D power pulse and enemy health; tags filter eligible objects, Damage callback also compatible with GP.18 boss. No projectiles, hitbox animation event timing or occlusion. Declare Power trigger.
using UnityEngine;
public class PlatformerEnemyHealth : MonoBehaviour {
 [Min(1)] public int maxHealth = 3;
 public int health;
 public bool defeated;
 public GameObject defeatVisual;
 void Start(){ health = Mathf.Max(1,maxHealth); }
 public void Damage(int amount){
  if(defeated || amount <= 0) return;
  health = Mathf.Max(0,health-amount);
  if(health == 0){ defeated = true; if(defeatVisual != null) defeatVisual.SetActive(true); gameObject.SetActive(false); }
 }
}
