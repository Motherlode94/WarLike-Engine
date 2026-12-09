using UnityEngine;
public class PlatformerInputActions : MonoBehaviour {
 public KeyCode left = KeyCode.A;
 public KeyCode right = KeyCode.D;
 public KeyCode jump = KeyCode.Space;
 public KeyCode sprint = KeyCode.LeftShift;
 public float horizontal;
 public bool jumpPressed;
 public bool sprintHeld;
 void Update(){
  horizontal = 0f;
  if(Input.GetKey(left)) horizontal -= 1f;
  if(Input.GetKey(right)) horizontal += 1f;
  jumpPressed = Input.GetKeyDown(jump);
  sprintHeld = Input.GetKey(sprint);
 }
}