using UnityEngine;
public class GripSettings : MonoBehaviour {
 public bool gripEnabled = false;
 public Vector3 gripOffset = new Vector3(0f, 0f, 0f);
 public Vector3 gripRotation = new Vector3(0f, 0f, 0f);
 public float gripWeight = 1f;
 public float rotationWeight = 1f;
 void Start() {
  Animator a = GetComponent<Animator>();
  a.SetGripOffset(gripOffset);
  a.SetGripRotation(gripRotation);
  a.SetGripWeight(gripWeight);
  a.SetGripRotationWeight(rotationWeight);
  a.SetGripEnabled(gripEnabled);
 }
}
