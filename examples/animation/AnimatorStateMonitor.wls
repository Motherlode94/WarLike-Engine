using UnityEngine;
public class AnimatorStateMonitor : MonoBehaviour {
 public bool idle;
 public float progress;
 public float duration;
 public bool looping;
 public bool transition;
 void Update() {
  Animator a = GetComponent<Animator>();
  AnimatorStateInfo info = a.GetCurrentAnimatorStateInfo(0);
  idle = info.IsName("idle");
  progress = info.normalizedTime;
  duration = info.length;
  looping = info.loop;
  transition = a.IsInTransition(0);
 }
}
