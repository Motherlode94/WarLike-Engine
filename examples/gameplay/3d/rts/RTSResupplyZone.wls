// Optional fictional RTS gameplay component; abstract inventory.
using UnityEngine;
public class RTSResupplyZone : MonoBehaviour {
 public string unitTag = "RTSUnit";
 [Min(0)] public int stock = 100;
 [Min(0.1f)] public float radius = 4f;
 [Min(1)] public int perTick = 2;
 private float timer;
 void Update(){
  timer += Time.deltaTime;
  if(timer < 1f || stock <= 0) return;
  timer -= 1f;
  GameObject[] units = GameObject.FindGameObjectsWithTag(unitTag);
  foreach(GameObject unit in units){
   if(stock > 0 && Vector3.Distance(unit.transform.position,transform.position) <= radius){
    RTSUnitAmmo ammo = unit.GetComponent<RTSUnitAmmo>();
    if(ammo != null) stock -= ammo.Refill(Mathf.Min(stock,perTick));
   }
  }
 }
}
