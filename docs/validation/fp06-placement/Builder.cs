using UnityEngine;
// Game code (not engine): the mouse moves the building's ghost, R turns it, left click builds, right click leaves the building mode.
public class Builder : MonoBehaviour {
 public int placed; public bool valid; public float rot; public bool building = true;
 void Update(){
  GameObject house = GameObject.Find("House");
  if(Input.GetKeyDown(KeyCode.R)) rot = rot + 90f;
  // Right click leaves the building mode (the game's rule).
  if(Input.GetMouseButtonDown(1)){ building = false; Placement.Cancel(); }
  if(!building) return;
  Ray r = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(r, out RaycastHit hit, 500f)){
   Vector3 p = hit.point; p.y = 0.25f; // on the ground, never on top of another building
   valid = Placement.Preview(house, p, rot, 1f);
   if(Input.GetMouseButtonDown(0)){ GameObject c = Placement.Confirm(); if(c != null) placed = placed + 1; }
  }
 }
}