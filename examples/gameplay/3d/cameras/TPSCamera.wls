using UnityEngine;
public class TPSCamera : MonoBehaviour {
 public GameObject target;
 [Min(0.1f)] public float distance = 5f;
 public float height = 1.2f;
 [Min(0)] public float sensitivity = 0.15f;
 [Min(0)] public float followSharpness = 12f;
 private float yaw;
 private float pitch = 15f;
 void Start(){ yaw = transform.eulerAngles.y; }
 void LateUpdate(){
  if(target == null) return;
  yaw += Input.GetAxis("Mouse X") * sensitivity;
  pitch = Mathf.Clamp(pitch + Input.GetAxis("Mouse Y") * sensitivity,-25f,75f);
  Quaternion orbit = Quaternion.Euler(pitch,yaw,0f);
  Vector3 focus = target.transform.position + Vector3.up * height;
  Vector3 desired = focus - orbit * Vector3.forward * distance;
  transform.position = Vector3.Lerp(transform.position,desired,Mathf.Clamp01(followSharpness*Time.deltaTime));
  transform.LookAt(focus);
 }
}
