// Optional example (3D FPS / TPS): fires a ray from the camera on click, damages the Health it hits, with a
// fire rate and a magazine reloaded with R. Put it on the player or on the camera.
using UnityEngine;
public class RaycastWeapon3D : MonoBehaviour {
 [Min(0)] public int damage = 25;
 [Min(0)] public float range = 60f;
 [Min(0)] public float fireInterval = 0.15f;
 [Min(1)] public int magazineSize = 12;
 [Min(0)] public float reloadTime = 1.2f;
 public KeyCode reloadKey = KeyCode.R;
 public int ammo;
 private float cooldown;
 private float reloading;
 void Start(){ ammo = magazineSize; }
 void Update(){
  cooldown -= Time.deltaTime;
  if(reloading > 0f){ reloading -= Time.deltaTime; if(reloading <= 0f) ammo = magazineSize; return; }
  if(Input.GetKeyDown(reloadKey) && ammo < magazineSize){ reloading = reloadTime; return; }
  if(!Input.GetMouseButton(0) || cooldown > 0f) return;
  if(ammo <= 0){ reloading = reloadTime; return; }
  cooldown = fireInterval; ammo = ammo - 1;
  Transform eye = Camera.main.transform;
  RaycastHit hit;
  if(Physics.Raycast(eye.position, eye.forward, out hit, range)){
   Health target = hit.collider.gameObject.GetComponent<Health>();
   if(target != null) target.TakeDamage(damage);
  }
 }
}
