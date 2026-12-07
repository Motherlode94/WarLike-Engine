// GP.08 Kinematic waypoint examples for fictional game objects; not flight/boat physics, collision-aware routing, or water-area navigation. Do not combine with dynamic rigidbody movement.
using UnityEngine;
public class RTSAirWaypoint : MonoBehaviour {
 public GameObject waypoint;
 [Min(0)] public float speed = 5f;
 [Min(0)] public float heightOffset = 3f;
 public bool moving;
 public bool arrived;
 void Update(){
  if(waypoint == null || !moving) return;
  Vector3 goal = waypoint.transform.position + new Vector3(0f,heightOffset,0f);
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
