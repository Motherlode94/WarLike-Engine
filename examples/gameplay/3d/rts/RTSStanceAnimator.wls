// GP.15 Animator data adapters only; author declares Suppressed/Morale/Engaged/Stance parameters, assigns clips and builds transitions. Stance affects animation only, not movement or hitboxes.
using UnityEngine;
public class RTSStanceAnimator : MonoBehaviour {
 [Range(0,2)] public int stance;
 private Animator animator;
 void Awake(){ animator = GetComponent<Animator>(); }
 public void SetStance(int value){ stance = Mathf.Clamp(value,0,2); }
 void LateUpdate(){ if(animator != null) animator.SetInteger("Stance",stance); }
}
