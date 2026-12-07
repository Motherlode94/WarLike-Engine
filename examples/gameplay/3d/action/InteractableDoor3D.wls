// Optional example (3D, every genre): a door that swings open or closed when the player presses a key nearby.
// Put it on the door's hinge object (the pivot is the hinge); the player is tagged « Player ».
using UnityEngine;
public class InteractableDoor3D : MonoBehaviour {
 public KeyCode useKey = KeyCode.E;
 [Min(0)] public float useDistance = 2f;
 public float openAngle = 95f;
 [Min(0)] public float swingSpeed = 180f;
 public bool open;
 private GameObject player;
 private float closedAngle;
 private float angle;
 void Start(){ player = GameObject.FindWithTag("Player"); closedAngle = transform.eulerAngles.y; angle = 0f; }
 void Update(){
  if(player != null && Input.GetKeyDown(useKey) && Vector3.Distance(transform.position,player.transform.position) <= useDistance) open = !open;
  float goal = open ? openAngle : 0f;
  angle = Mathf.MoveTowards(angle,goal,swingSpeed*Time.deltaTime);
  transform.rotation = Quaternion.Euler(0f,closedAngle+angle,0f);
 }
}
