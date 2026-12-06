using UnityEngine;
public class AnimatorParameters : MonoBehaviour {
 public float pace = 0f;
 public bool active = false;
 void Update() {
  Animator a = GetComponent<Animator>();
  a.SetFloat("pace", pace);
  a.SetBool("active", active);
 }
}
