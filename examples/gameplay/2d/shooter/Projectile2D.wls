// Optional example (2D): a projectile that flies straight ahead (its local up), damages a Health it touches,
// then disappears. Needs a Collider 2D set as trigger and a kinematic or dynamic Rigidbody 2D.
using UnityEngine;
public class Projectile2D : MonoBehaviour {
 [Min(0)] public float speed = 12f;
 [Min(0)] public float lifetime = 2f;
 [Min(0)] public int damage = 10;
 public string ignoreTag = "Player";
 private float age;
 void Update(){
  transform.Translate(Vector3.up * speed * Time.deltaTime);
  age += Time.deltaTime;
  if(age >= lifetime) Destroy(gameObject);
 }
 void OnTriggerEnter2D(Collider2D other){
  if(other.CompareTag(ignoreTag)) return;
  Health target = other.gameObject.GetComponent<Health>();
  if(target != null) target.TakeDamage(damage);
  Destroy(gameObject);
 }
}
