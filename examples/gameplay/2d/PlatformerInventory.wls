// GP.21 Counter-based runtime inventory, key consumption and experience/levels, attach pickup listener to player and assign player reference. Tags Key/Crystal/Player and separate gate trigger must be authored. No save persistence, drag-and-drop inventory UI, or item database.
using UnityEngine;
public class PlatformerInventory : MonoBehaviour {
 public int keys;
 public int crystals;
 public int experience;
 [Min(1)] public int level = 1;
 [Min(1)] public int experiencePerLevel = 10;
 public void AddKey(){ keys++; }
 public bool SpendKey(){ if(keys <= 0) return false; keys--; return true; }
 public void AddCrystal(){ crystals++; }
 public void GainExperience(int amount){
  if(amount <= 0) return;
  experience += amount;
  int threshold = Mathf.Max(1,experiencePerLevel);
  int gained = Mathf.FloorToInt(experience/(float)threshold);
  level += gained; experience -= gained*threshold;
 }
}
