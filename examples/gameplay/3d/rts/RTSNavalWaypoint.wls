// GP.08 Kinematic waypoint examples for fictional game objects; not flight/boat physics, collision-aware routing, or water-area navigation. Do not combine with dynamic rigidbody movement.
using UnityEngine;
public class RTSNavalWaypoint : MonoBehaviour {
 public GameObject waypoint;
 public float waterHeight;
 [Min(0)] public float speed = 2f;
 public bool moving;
 public bool arrived;
 void Update(){
  if(!moving || waypoint == null) return;
  Vector3 goal = new Vector3(waypoint.transform.position.x,waterHeight,waypoint.transform.position.z);
  Vector3 current = transform.position;
  Vector3 delta = goal - current;
  float step = Mathf.Max(0f,speed)*Time.deltaTime;
  if(delta.magnitude <= step || delta.magnitude < 0.001f){
   transform.position = goal; moving = false; arrived = true;
  } else {
   Vector3 direction = delta.normalized;
   transform.position = current + direction*step;
  }
 }
 public void SetWaypoint(GameObject value){ waypoint = value; arrived = false; moving = value != null; }
 public void Stop(){ moving = false; }
}
