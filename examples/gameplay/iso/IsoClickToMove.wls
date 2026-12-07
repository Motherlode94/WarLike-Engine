// Optional example (2.5D isometric): click a cell of the isometric Tilemap and the object walks there along
// IsoGrid.FindPath (8 directions, no corner cutting), then stops. The path follows walkable cells only.
using UnityEngine;
public class IsoClickToMove : MonoBehaviour {
 [Min(0)] public float speed = 2.5f;
 public bool allowDiagonal = true;
 private Vector2[] path;
 private int index;
 void Update(){
  if(Input.GetMouseButtonDown(0)){
   Vector3 mouse = Camera.main.ScreenToWorldPoint(Input.mousePosition);
   path = IsoGrid.FindPath(new Vector2(transform.position.x,transform.position.y), new Vector2(mouse.x,mouse.y), allowDiagonal);
   index = 0;
  }
  if(path == null || index >= path.Length) return;
  Vector2 next = path[index];
  Vector2 here = new Vector2(transform.position.x,transform.position.y);
  Vector2 step = Vector2.MoveTowards(here,next,speed*Time.deltaTime);
  transform.position = new Vector3(step.x,step.y,transform.position.z);
  if(Vector2.Distance(step,next) < 0.01f) index = index + 1;
 }
}
