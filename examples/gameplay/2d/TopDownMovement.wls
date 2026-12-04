using UnityEngine;
public class TopDownMovement : MonoBehaviour {
 [Min(0)] public float speed = 4f;
 private Rigidbody2D rb;
 void Awake(){ rb = GetComponent<Rigidbody2D>(); }
 void Update(){
  float x = Input.GetAxis("Horizontal");
  float y = Input.GetAxis("Vertical");
  float length = Mathf.Sqrt(x*x+y*y);
  if(length > 1f){ x = x/length; y = y/length; }
  rb.velocity = new Vector2(x*speed,y*speed);
 }
}