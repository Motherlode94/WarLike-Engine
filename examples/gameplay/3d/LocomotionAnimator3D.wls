using UnityEngine;
public class LocomotionAnimator3D : MonoBehaviour {
 public Animator animator;
 [Min(0)] public float movingThreshold = 0.05f;
 private CharacterController controller;
 void Awake(){
  controller = GetComponent<CharacterController>();
  if(animator == null) animator = GetComponent<Animator>();
 }
 void LateUpdate(){
  if(controller == null || animator == null) return;
  Vector3 velocity = controller.velocity;
  Vector3 planar = new Vector3(velocity.x,0f,velocity.z);
  animator.SetFloat("Speed",planar.magnitude);
  animator.SetFloat("VerticalSpeed",velocity.y);
  animator.SetBool("Moving",planar.magnitude > movingThreshold);
  animator.SetBool("Grounded",controller.isGrounded);
 }
}
