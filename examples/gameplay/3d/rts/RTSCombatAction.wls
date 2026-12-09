// GP.04 optional game component. Game-only damage callback to GP.03 ApplyGameDamage; no projectiles, automatic target acquisition, real weapon properties or automatic line-of-sight. Declare Attack trigger.
using UnityEngine;
public class RTSCombatAction : MonoBehaviour {
 public GameObject target;
 public string targetTag = "EnemyUnit";
 [Min(0)] public float actionRange = 6f;
 [Min(0.1f)] public float actionInterval = 1f;
 [Min(0)] public int damage = 10;
 public bool engaged;
 private float timer;
 private Animator animator;
 void Start(){ animator = GetComponent<Animator>(); }
 void Update(){
  timer = Mathf.Max(0f,timer-Time.deltaTime);
  engaged = false;
  if(target == null || !target.activeInHierarchy || !target.CompareTag(targetTag)) return;
  if(Vector3.Distance(transform.position,target.transform.position) > actionRange) return;
  engaged = true;
  if(timer > 0f) return;
  timer = Mathf.Max(0.1f,actionInterval);
  target.SendMessage("ApplyGameDamage",damage);
  if(animator != null) animator.SetTrigger("Attack");
 }
 public void SetTarget(GameObject value){ target = value; }
 public void ClearTarget(){ target = null; engaged = false; }
}
