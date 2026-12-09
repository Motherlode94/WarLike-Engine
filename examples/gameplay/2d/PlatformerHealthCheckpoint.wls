using UnityEngine;
public class PlatformerHealthCheckpoint : MonoBehaviour {
 [Min(1)] public int maxHealth = 3;
 [Min(1)] public int maxLives = 3;
 [Min(0)] public float invulnerabilitySeconds = 1f;
 public float killHeight = -20f;
 public GameObject missionObject;
 public int health;
 public int lives;
 public bool defeated;
 public Vector3 checkpoint;
 private float immunity;
 private Rigidbody2D rb;
 void Start(){
  rb = GetComponent<Rigidbody2D>();
  health = Mathf.Max(1,maxHealth);
  lives = Mathf.Max(1,maxLives);
  checkpoint = transform.position;
 }
 void Update(){
  immunity = Mathf.Max(0f,immunity-Time.deltaTime);
  if(!defeated && transform.position.y < killHeight) Respawn();
 }
 public void SetCheckpoint(Vector3 point){ if(!defeated) checkpoint = point; }
 public void Damage(int amount){
  if(defeated || immunity > 0f || amount <= 0) return;
  health = Mathf.Max(0,health-amount);
  immunity = invulnerabilitySeconds;
  if(health == 0) Respawn();
 }
 public void Respawn(){
  if(defeated) return;
  lives--;
  if(lives <= 0){
   defeated = true;
   if(rb != null) rb.velocity = Vector2.zero;
   if(missionObject != null){ PlatformerMission m = missionObject.GetComponent<PlatformerMission>(); if(m != null) m.Fail(); }
   return;
  }
  health = Mathf.Max(1,maxHealth);
  transform.position = checkpoint;
  if(rb != null) rb.velocity = Vector2.zero;
  immunity = invulnerabilitySeconds;
 }
 void OnTriggerEnter2D(Collider2D other){
  if(other.CompareTag("Checkpoint")) SetCheckpoint(other.transform.position);
  if(other.CompareTag("Hazard")) Damage(1);
  if(other.CompareTag("FallZone")) Respawn();
 }
}