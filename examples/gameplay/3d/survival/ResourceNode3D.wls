// Optional example (3D survival / crafting): a tree, rock or crate the player harvests by holding a key nearby.
// Each harvest adds to a saved counter (Save.SetInt), so the amount survives a reload; the node disappears
// when empty and can grow back after a delay.
using UnityEngine;
public class ResourceNode3D : MonoBehaviour {
 public string resourceKey = "wood";
 [Min(1)] public int amount = 5;
 [Min(0)] public float harvestTime = 0.8f;
 [Min(0)] public float useDistance = 2.2f;
 [Min(0)] public float regrowTime = 30f;
 public KeyCode useKey = KeyCode.E;
 private GameObject player;
 private int left;
 private float progress;
 private float regrow;
 void Start(){ player = GameObject.FindWithTag("Player"); left = amount; }
 void Update(){
  if(left <= 0){ regrow -= Time.deltaTime; if(regrow <= 0f && regrowTime > 0f){ left = amount; transform.localScale = new Vector3(1f,1f,1f); } return; }
  bool near = player != null && Vector3.Distance(transform.position,player.transform.position) <= useDistance;
  if(near && Input.GetKey(useKey)) progress += Time.deltaTime; else progress = 0f;
  if(progress < harvestTime) return;
  progress = 0f; left = left - 1;
  Save.SetInt(resourceKey, Save.GetInt(resourceKey,0) + 1);
  if(left <= 0){ regrow = regrowTime; transform.localScale = new Vector3(0.01f,0.01f,0.01f); }
 }
}
