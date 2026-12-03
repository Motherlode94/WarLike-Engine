export const slimeQuestScripts = [
  {
    "name": "Mouvement.wls",
    "source": "public class Mouvement : MonoBehaviour {\npublic float speed = 5;\npublic float sprintSpeed = 8;\nprivate Rigidbody2D rb;\nvoid Awake(){rb=GetComponent<Rigidbody2D>();} void Update(){if(rb==null)return;\nfloat h=Input.GetAxisRaw(\"Horizontal\");\nfloat s=speed;\nif(Input.GetKey(KeyCode.LeftShift))s=sprintSpeed;\nrb.velocity=new Vector2(h*s,rb.velocity.y);}\n}\n"
  },
  {
    "name": "Jump.wls",
    "source": "public class Jump : MonoBehaviour {\npublic float jumpSpeed=8;\nprivate Rigidbody2D rb;\nvoid Awake(){rb=GetComponent<Rigidbody2D>();} void Update(){if(rb==null)return;\nif(Input.GetButtonDown(\"Jump\") && Rigidbody.IsGrounded())rb.velocity=new Vector2(rb.velocity.x,jumpSpeed);}\n}\n"
  },
  {
    "name": "Orientation.wls",
    "source": "public class Orientation : MonoBehaviour {\nprivate SpriteRenderer sprite;\nvoid Awake(){sprite=GetComponent<SpriteRenderer>();} void Update(){if(sprite==null)return;\nfloat h=Input.GetAxisRaw(\"Horizontal\");\nif(h>0)sprite.flipX=false;\nif(h<0)sprite.flipX=true;}\n}\n"
  },
  {
    "name": "CameraFollow.wls",
    "source": "public class CameraFollow : MonoBehaviour {\npublic GameObject player;\npublic float smooth=5;\npublic Vector3 offset=new Vector3(0,0,0);\nvoid LateUpdate(){if(player==null)return;\ntransform.position=Vector3.Lerp(transform.position,player.transform.position+offset,Mathf.Clamp01(Time.deltaTime*smooth));}\n}\n"
  },
  {
    "name": "MovingPlatform.wls",
    "source": "public class MovingPlatform : MonoBehaviour {\npublic float distance=4;\npublic float speed=1;\npublic bool vertical=false;\nprivate Vector3 origin;\nvoid Start(){origin=transform.position;} void Update(){float d=Mathf.PingPong(Time.time*speed,distance);\nif(vertical)transform.position=origin+new Vector3(0,d,0);\nelse transform.position=origin+new Vector3(d,0,0);}\n}\n"
  },
  {
    "name": "PlayerAnimation.wls",
    "source": "public class PlayerAnimation : MonoBehaviour {\nprivate Rigidbody2D rb;\nprivate Animator anim;\nvoid Awake(){rb=GetComponent<Rigidbody2D>();anim=GetComponent<Animator>();} void Update(){if(rb==null || anim==null)return;\nanim.SetFloat(\"Speed\",Mathf.Abs(rb.velocity.x));\nanim.SetFloat(\"VerticalSpeed\",rb.velocity.y);\nanim.SetBool(\"Grounded\",Rigidbody.IsGrounded());}\n}\n"
  },
  {
    "name": "SlimeAI.wls",
    "source": "public class SlimeAI : MonoBehaviour {\npublic float speed=2;\npublic float distance=3;\nprivate Vector3 origin;\nvoid Start(){origin=transform.position;} void Update(){float d=Mathf.PingPong(Time.time*speed,distance);\ntransform.position=new Vector3(origin.x+d,transform.position.y,origin.z);}\n}\n"
  },
  {
    "name": "FlyingEnemy.wls",
    "source": "public class FlyingEnemy : MonoBehaviour {\npublic float speed=1;\npublic float distance=3;\npublic float amplitude=1;\nprivate Vector3 origin;\nvoid Start(){origin=transform.position;} void Update(){transform.position=origin+new Vector3(Mathf.PingPong(Time.time*speed,distance),Mathf.Sin(Time.time*speed)*amplitude,0);}\n}\n"
  },
  {
    "name": "Coin.wls",
    "source": "public class Coin : MonoBehaviour {\npublic int points=1;\nprivate bool collected=false;\nvoid OnTriggerEnter2D(Collider2D other){if(collected)return;\nif(other.gameObject.CompareTag(\"Player\")){collected=true;\nDebug.Log(points);\ngameObject.SetActive(false);}}\n}\n"
  },
  {
    "name": "Health.wls",
    "source": "public class Health : MonoBehaviour {\npublic int maxHealth=3;\npublic int health=3;\nvoid Start(){health=maxHealth;} public void Damage(int amount){if(amount>0)health=Mathf.Max(0,health-amount);\nif(health==0)gameObject.SetActive(false);} public void Heal(int amount){if(amount>0)health=Mathf.Min(maxHealth,health+amount);}\n}\n"
  },
  {
    "name": "Respawn.wls",
    "source": "public class Respawn : MonoBehaviour {\npublic float deathY=-20;\nprivate Vector3 spawn;\nprivate Rigidbody2D rb;\nvoid Start(){spawn=transform.position;rb=GetComponent<Rigidbody2D>();} void Update(){if(transform.position.y<deathY){transform.position=spawn;if(rb!=null)rb.velocity=new Vector2(0,0);}}\n}\n"
  },
  {
    "name": "LevelExit.wls",
    "source": "public class LevelExit : MonoBehaviour {\npublic string nextScene=\"\";\nvoid OnTriggerEnter2D(Collider2D other){if(other.gameObject.CompareTag(\"Player\") && nextScene!=\"\")Scene.Load(nextScene);}\n}\n"
  }
];
