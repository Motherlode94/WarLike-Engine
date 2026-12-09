using UnityEngine;
using UnityEngine.AI;
public class RTSUnitAnimator : MonoBehaviour {
 public string speedParameter = "Speed";
 public string movingParameter = "Moving";
 public float movingThreshold = 0.1f;
 private Animator animator;
 private Vector3 previous;
 void Start(){ animator = GetComponent<Animator>(); previous = transform.position; }
 void LateUpdate(){
  Vector3 current = transform.position;
  float speed = Vector3.Distance(current,previous)/Mathf.Max(0.001f,Time.deltaTime);
  previous = current;
  if(animator != null){ animator.SetFloat(speedParameter,speed); animator.SetBool(movingParameter,speed > movingThreshold); }
 }
}