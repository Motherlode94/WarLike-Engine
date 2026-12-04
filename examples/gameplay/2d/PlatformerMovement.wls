using UnityEngine;
public class PlatformerMovement : MonoBehaviour {
 [Header("Movement")] [Min(0)] public float walkSpeed = 4f;
 [Min(0)] public float runSpeed = 7f;
 public KeyCode sprintKey = KeyCode.LeftShift;
 private Rigidbody2D rb;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); }
 void Update(){
  float h = Input.GetAxis("Horizontal");
  float speed = Input.GetKey(sprintKey) ? runSpeed : walkSpeed;
  rb.velocity = new Vector2(h * speed, rb.velocity.y);
 }
}