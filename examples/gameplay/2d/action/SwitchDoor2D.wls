// Optional example (2D): a switch the player turns on with a key when standing in its trigger; it opens
// (hides) or closes a door object. Put it on a switch with a trigger Collider 2D.
using UnityEngine;
public class SwitchDoor2D : MonoBehaviour {
 public GameObject door;
 public KeyCode useKey = KeyCode.E;
 public bool startsOpen;
 private bool playerNear;
 private bool open;
 void Start(){ open = startsOpen; if(door != null) door.SetActive(!open); }
 void OnTriggerEnter2D(Collider2D other){ if(other.CompareTag("Player")) playerNear = true; }
 void OnTriggerExit2D(Collider2D other){ if(other.CompareTag("Player")) playerNear = false; }
 void Update(){
  if(playerNear && Input.GetKeyDown(useKey)){ open = !open; if(door != null) door.SetActive(!open); }
 }
}
