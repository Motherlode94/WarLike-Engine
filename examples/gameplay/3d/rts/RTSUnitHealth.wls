// GP.03 optional game component. Abstract game health and morale; cover is an author-supplied coefficient, not automatic obstacle analysis. Defeat visual should be an independent object.
using UnityEngine;
public class RTSUnitHealth : MonoBehaviour {
 [Min(1)] public int maxHealth = 100;
 public int health;
 public bool defeated;
 public GameObject defeatVisual;
 void Start(){ health = Mathf.Max(1,maxHealth); }
 public void ApplyGameDamage(int amount){
  if(defeated || amount <= 0) return;
  health = Mathf.Max(0,health-amount);
  if(health == 0){
   defeated = true;
   if(defeatVisual != null) defeatVisual.SetActive(true);
   gameObject.SetActive(false);
  }
 }
 public void RestoreHealth(int amount){ if(!defeated && amount > 0) health = Mathf.Min(maxHealth,health+amount); }
}
