using UnityEngine;
public class RTSCamera : MonoBehaviour {
 [Min(0)] public float panSpeed = 12f;
 [Min(0)] public float rotateSpeed = 90f;
 [Min(0)] public float zoomSpeed = 2f;
 public float minHeight = 5f;
 public float maxHeight = 40f;
 public KeyCode rotateLeft = KeyCode.Q;
 public KeyCode rotateRight = KeyCode.E;
 void Update(){
  Vector3 forward = transform.forward;
  forward.y = 0f;
  forward = forward.normalized;
  Vector3 right = new Vector3(forward.z,0f,-forward.x);
  Vector3 move = forward*Input.GetAxis("Vertical") + right*Input.GetAxis("Horizontal");
  if(move.magnitude > 1f) move = move.normalized;
  Vector3 position = transform.position;
  Vector3 p = position + move*panSpeed*Time.deltaTime;
  p.y = Mathf.Clamp(p.y-Input.mouseScrollDelta.y*zoomSpeed,minHeight,maxHeight);
  transform.position = p;
  float turn = 0f;
  if(Input.GetKey(rotateLeft)) turn -= 1f;
  if(Input.GetKey(rotateRight)) turn += 1f;
  Vector3 angles = transform.eulerAngles;
  transform.rotation = Quaternion.Euler(angles.x,angles.y+turn*rotateSpeed*Time.deltaTime,angles.z);
 }
}
