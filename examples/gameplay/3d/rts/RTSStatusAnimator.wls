// GP.15 Animator data adapters only; author declares Suppressed/Morale/Engaged/Stance parameters, assigns clips and builds transitions. Stance affects animation only, not movement or hitboxes.
using UnityEngine;
public class RTSStatusAnimator : MonoBehaviour {
 private Animator animator;
 private RTSMoraleCover morale;
 private RTSCombatAction combat;
 void Awake(){
  animator = GetComponent<Animator>();
  morale = GetComponent<RTSMoraleCover>();
  combat = GetComponent<RTSCombatAction>();
 }
 void LateUpdate(){
  if(animator == null) return;
  if(morale != null){ animator.SetBool("Suppressed",morale.suppressed); animator.SetFloat("Morale",morale.morale); }
  if(combat != null) animator.SetBool("Engaged",combat.engaged);
 }
}
