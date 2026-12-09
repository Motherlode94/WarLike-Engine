// GP.14 Distance-based fictional map visibility and author-placed fog overlays. No occlusion, GPU fog texture, network security or combat integration.
using UnityEngine;
public class RTSFogTile : MonoBehaviour {
 public string observerTag = "RTSUnit";
 public GameObject unexploredVisual;
 public GameObject exploredVisual;
 [Min(0)] public float radius = 6f;
 public bool visibleNow;
 public bool explored;
 private float timer;
 void Update(){
  timer -= Time.deltaTime;
  if(timer > 0f) return;
  timer = 0.25f;
  visibleNow = false;
  GameObject[] observers = GameObject.FindGameObjectsWithTag(observerTag);
  foreach(GameObject observer in observers){
   if(observer.activeInHierarchy && Vector3.Distance(observer.transform.position,transform.position) <= radius) visibleNow = true;
  }
  if(visibleNow) explored = true;
  if(unexploredVisual != null && unexploredVisual != gameObject) unexploredVisual.SetActive(!explored);
  if(exploredVisual != null && exploredVisual != gameObject) exploredVisual.SetActive(explored && !visibleNow);
 }
}
