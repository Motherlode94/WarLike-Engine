// GP.21 Counter-based runtime inventory, key consumption and experience/levels, attach pickup listener to player and assign player reference. Tags Key/Crystal/Player and separate gate trigger must be authored. No save persistence, drag-and-drop inventory UI, or item database.
using UnityEngine;
public class PlatformerLockedGate : MonoBehaviour {
 public GameObject gate;
 public string playerTag = "Player";
 public bool opened;
 void OnTriggerEnter2D(Collider2D other){
  if(opened || gate == null || gate == gameObject || !other.CompareTag(playerTag)) return;
  PlatformerInventory inventory = other.gameObject.GetComponent<PlatformerInventory>();
  if(inventory != null && inventory.SpendKey()){ opened = true; gate.SetActive(false); }
 }
}
