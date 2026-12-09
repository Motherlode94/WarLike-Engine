// GP.14 Distance-based fictional map visibility and author-placed fog overlays. No occlusion, GPU fog texture, network security or combat integration.
using UnityEngine;
public class RTSVisibilityMarker : MonoBehaviour {
 public string observerTag = "RTSUnit";
 [Min(0)] public float revealRadius = 8f;
 public GameObject mapMarker;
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
   if(observer.activeInHierarchy && Vector3.Distance(observer.transform.position,transform.position) <= revealRadius) visibleNow = true;
  }
  if(visibleNow) explored = true;
  if(mapMarker != null && mapMarker != gameObject) mapMarker.SetActive(visibleNow);
 }
}
