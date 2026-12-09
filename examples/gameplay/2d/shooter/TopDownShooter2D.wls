// Optional example (2D top-down shooter): the object turns towards the mouse and fires a projectile prefab.
// Put it on the player with TopDownMovement; « projectile » is a prefab carrying Projectile2D.
using UnityEngine;
public class TopDownShooter2D : MonoBehaviour {
 public GameObject projectile;
 [Min(0)] public float fireInterval = 0.25f;
 [Min(0)] public float muzzleDistance = 0.6f;
 public bool aimAtMouse = true;
 private float cooldown;
 void Update(){
  cooldown -= Time.deltaTime;
  Vector2 aim = new Vector2(0f,1f);
  if(aimAtMouse){
   Vector3 mouse = Camera.main.ScreenToWorldPoint(Input.mousePosition);
   aim = new Vector2(mouse.x - transform.position.x, mouse.y - transform.position.y);
   if(aim.magnitude > 0.01f){
    float angle = Mathf.Atan2(aim.y,aim.x) * Mathf.Rad2Deg - 90f;
    transform.rotation = Quaternion.Euler(0f,0f,angle);
   }
  }
  if(Input.GetMouseButton(0) && cooldown <= 0f && projectile != null){
   cooldown = fireInterval;
   Vector2 direction = aim.normalized;
   Vector3 origin = transform.position;
   Vector3 spawn = new Vector3(origin.x + direction.x*muzzleDistance, origin.y + direction.y*muzzleDistance, origin.z);
   Instantiate(projectile, spawn, transform.rotation);
  }
 }
}
