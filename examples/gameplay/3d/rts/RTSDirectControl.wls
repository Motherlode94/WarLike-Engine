// GP.12 Attach to only one eligible unit for this prototype; configure separate authored strategy and FPS/TPS cameras, CharacterController and optional NavMeshAgent. F toggles direct movement. No global exclusive possession manager, gravity or camera target rebinding; camera activation and navigation restoration need browser verification.
using UnityEngine;
using UnityEngine.AI;
public class RTSDirectControl : MonoBehaviour {
 public GameObject strategyCamera;
 public GameObject directCamera;
 public GameObject directionReference;
 public KeyCode toggleKey = KeyCode.F;
 [Min(0)] public float speed = 4f;
 public bool controlling;
 private NavMeshAgent agent;
 private CharacterController controller;
 void Awake(){ agent = GetComponent<NavMeshAgent>(); controller = GetComponent<CharacterController>(); }
 public void Enter(){
  if(controlling || controller == null || strategyCamera == null || directCamera == null || strategyCamera == directCamera) return;
  if(agent != null){ agent.ResetPath(); agent.enabled = false; }
  strategyCamera.SetActive(false);
  directCamera.SetActive(true);
  controlling = true;
 }
 public void Exit(){
  if(!controlling) return;
  directCamera.SetActive(false);
  strategyCamera.SetActive(true);
  if(agent != null) agent.enabled = true;
  controlling = false;
 }
 void Update(){
  if(Input.GetKeyDown(toggleKey)){
   if(controlling) Exit();
   else { RTSUnitOrders orders = GetComponent<RTSUnitOrders>(); if(orders != null && orders.selected) Enter(); }
  }
  if(!controlling || controller == null) return;
  Vector3 direction = new Vector3(Input.GetAxis("Horizontal"),0f,Input.GetAxis("Vertical"));
  if(directionReference != null){
   Vector3 forward = directionReference.transform.forward;
   forward.y = 0f;
   if(forward.magnitude > 0.001f){
    forward = forward.normalized;
    direction = new Vector3(forward.z,0f,-forward.x)*direction.x + forward*direction.z;
   }
  }
  if(direction.magnitude > 1f) direction = direction.normalized;
  controller.Move(direction*speed*Time.deltaTime);
 }
}
