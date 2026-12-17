using UnityEngine;
// Game code (not engine): keys 1 / 2 choose the tower, the mouse moves its ghost, left click builds.
public class Builder : MonoBehaviour {
 public int placed; public bool valid; public string model = "SquareTower";
 void Update(){
  if(Input.GetKeyDown(KeyCode.Alpha1)) model = "SquareTower";
  if(Input.GetKeyDown(KeyCode.Alpha2)) model = "RoundTower";
  Ray r = Camera.main.ScreenPointToRay(Input.mousePosition);
  if(Physics.Raycast(r, out RaycastHit hit, 500f)){
   Vector3 p = hit.point; p.y = 0.25f;
   valid = Placement.Preview(GameObject.Find(model), p, 0f, 0f);
   if(Input.GetMouseButtonDown(0)){ GameObject c = Placement.Confirm(); if(c != null) placed = placed + 1; }
  }
 }
}