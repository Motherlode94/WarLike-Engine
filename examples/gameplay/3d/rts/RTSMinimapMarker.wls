// GP.10 Text HUD adapter and normalized map-coordinate data for author-created markers. No minimap renderer, input projection, fog-of-war, or UI scene.
using UnityEngine;
public class RTSMinimapMarker : MonoBehaviour {
 public GameObject trackedObject;
 public Vector3 mapMin = new Vector3(-20f,0f,-20f);
 public Vector3 mapMax = new Vector3(20f,0f,20f);
 public Vector2 normalizedPosition = new Vector2(0f,0f);
 public bool tracked;
 void Update(){
  tracked = trackedObject != null && trackedObject.activeInHierarchy;
  if(!tracked) return;
  Vector3 p = trackedObject.transform.position;
  float width = Mathf.Max(0.001f,mapMax.x-mapMin.x);
  float depth = Mathf.Max(0.001f,mapMax.z-mapMin.z);
  normalizedPosition = new Vector2(Mathf.Clamp01((p.x-mapMin.x)/width),Mathf.Clamp01((p.z-mapMin.z)/depth));
 }
}
