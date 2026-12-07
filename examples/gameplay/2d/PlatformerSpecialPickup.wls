// GP.21 Counter-based runtime inventory, key consumption and experience/levels, attach pickup listener to player and assign player reference. Tags Key/Crystal/Player and separate gate trigger must be authored. No save persistence, drag-and-drop inventory UI, or item database.
using UnityEngine;
public class PlatformerSpecialPickup : MonoBehaviour {
 public GameObject player;
 void OnTriggerEnter2D(Collider2D other){
  if(player == null) return;
  PlatformerInventory inventory = player.GetComponent<PlatformerInventory>();
  if(inventory == null) return;
  if(other.CompareTag("Key")){ inventory.AddKey(); Destroy(other.gameObject); }
  else if(other.CompareTag("Crystal")){ inventory.AddCrystal(); inventory.GainExperience(2); Destroy(other.gameObject); }
 }
}
