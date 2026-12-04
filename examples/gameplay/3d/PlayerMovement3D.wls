using UnityEngine;
public class PlayerMovement3D : MonoBehaviour {
 [Header("Movement")] [Min(0)] public float walkSpeed = 4f;
 [Min(0)] public float runSpeed = 7f;
 [Min(0)] public float jumpSpeed = 5f;
 [Min(0)] public float gravity = 15f;
 public KeyCode sprintKey = KeyCode.LeftShift;
 public KeyCode jumpKey = KeyCode.Space;
 public bool faceMovement = true;
 public GameObject directionReference;
 private CharacterController controller;
 private float verticalSpeed;
 void Awake(){ controller = GetComponent<CharacterController>(); }
 void Update(){
  float x = Input.GetAxis("Horizontal");
  float z = Input.GetAxis("Vertical");
  Vector3 direction = new Vector3(x,0f,z);
  if(directionReference != null){
   Vector3 forward = directionReference.transform.forward;
   forward.y = 0f;
   if(forward.magnitude > 0.001f){
    forward = forward.normalized;
    Vector3 right = new Vector3(forward.z,0f,-forward.x);
    direction = right*x + forward*z;
   }
  }
  if(direction.magnitude > 1f) direction = direction.normalized;
  if(faceMovement && direction.magnitude > 0.001f) transform.rotation = Quaternion.LookRotation(direction);
  float speed = Input.GetKey(sprintKey) ? runSpeed : walkSpeed;
  if(controller.isGrounded && verticalSpeed < 0f) verticalSpeed = -1f;
  if(controller.isGrounded && Input.GetKeyDown(jumpKey)) verticalSpeed = jumpSpeed;
  verticalSpeed -= gravity * Time.deltaTime;
  Vector3 velocity = direction * speed + Vector3.up * verticalSpeed;
  controller.Move(velocity * Time.deltaTime);
 }
}
