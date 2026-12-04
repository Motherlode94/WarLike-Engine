using UnityEngine;
public class LocomotionAnimator2D : MonoBehaviour {
 public Animator animator;
 [Min(0)] public float movingThreshold = 0.05f;
 private Rigidbody2D body;
 void Awake(){
  body = GetComponent<Rigidbody2D>();
  if(animator == null) animator = GetComponent<Animator>();
 }
 void LateUpdate(){
  if(body == null || animator == null) return;
  Vector2 velocity = body.velocity;
  float speed = Mathf.Abs(velocity.x);
  animator.SetFloat("Speed",speed);
  animator.SetFloat("VerticalSpeed",velocity.y);
  animator.SetBool("Moving",speed > movingThreshold);
 }
}
