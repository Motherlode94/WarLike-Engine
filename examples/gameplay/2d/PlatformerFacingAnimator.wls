// GP.17 Replace PlatformerMovement with AdvancedMovement; retain existing PlatformerJump (already supports double jump, coyote time and buffer). Configure AZERTY left=Q. Do not combine with native controller. Facing adapter requires Dashing Animator parameter. No scene changes.
using UnityEngine;
public class PlatformerFacingAnimator : MonoBehaviour {
 private PlatformerAdvancedMovement movement;
 private SpriteRenderer sprite;
 private Animator animator;
 void Awake(){
  movement = GetComponent<PlatformerAdvancedMovement>();
  sprite = GetComponent<SpriteRenderer>();
  animator = GetComponent<Animator>();
 }
 void LateUpdate(){
  if(movement == null) return;
  if(sprite != null) sprite.flipX = movement.facing < 0f;
  if(animator != null) animator.SetBool("Dashing",movement.dashing);
 }
}
