// GP.18 Patrol between two author markers using a dynamic Rigidbody2D; no automatic edge detection. Boss health and phase data expose Phase/Defeated animator parameters; actual phase-specific attacks and animations are authored separately.
using UnityEngine;
public class PlatformerBossPhases : MonoBehaviour {
 [Min(1)] public int maxHealth = 30;
 public int health;
 public int phase = 1;
 public bool defeated;
 private Animator animator;
 void Start(){ health = Mathf.Max(1,maxHealth); animator = GetComponent<Animator>(); }
 public void Damage(int amount){
  if(defeated || amount <= 0) return;
  health = Mathf.Max(0,health-amount);
  if(health == 0){ defeated = true; if(animator != null) animator.SetBool("Defeated",true); return; }
  float ratio = health/(float)Mathf.Max(1,maxHealth);
  if(ratio <= 0.3f) phase = 3;
  else if(ratio <= 0.65f) phase = 2;
  if(animator != null) animator.SetInteger("Phase",phase);
 }
}
