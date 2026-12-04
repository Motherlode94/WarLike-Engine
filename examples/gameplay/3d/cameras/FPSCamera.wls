using UnityEngine;
public class FPSCamera : MonoBehaviour {
 public GameObject player;
 public Vector3 eyeOffset = new Vector3(0f,0.65f,0f);
 [Min(0)] public float sensitivity = 0.15f;
 [Range(0f,89f)] public float pitchLimit = 85f;
 private float yaw;
 private float pitch;
 void Start(){ if(player != null) yaw = player.transform.eulerAngles.y; }
 void LateUpdate(){
  if(player == null) return;
  yaw += Input.GetAxis("Mouse X") * sensitivity;
  pitch = Mathf.Clamp(pitch + Input.GetAxis("Mouse Y") * sensitivity,-pitchLimit,pitchLimit);
  player.transform.rotation = Quaternion.Euler(0f,yaw,0f);
  transform.position = player.transform.position + eyeOffset;
  transform.rotation = Quaternion.Euler(pitch,yaw,0f);
 }
}
