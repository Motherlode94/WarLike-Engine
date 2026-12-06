using UnityEngine;
public class RTSCommandPoints : MonoBehaviour {
 public string sectorTag = "Objective";
 [Min(0)] public int startingPoints = 300;
 [Min(1)] public int maxPoints = 1000;
 [Min(0)] public int baseIncome = 2;
 [Min(0)] public int incomePerSector = 3;
 public int points;
 public int ownedSectors;
 private float timer;
 void Start(){ points = Mathf.Clamp(startingPoints,0,maxPoints); }
 void Update(){
  timer += Time.deltaTime;
  if(timer < 1f) return;
  timer -= 1f;
  ownedSectors = 0;
  GameObject[] sectors = GameObject.FindGameObjectsWithTag(sectorTag);
  foreach(GameObject sector in sectors){
   RTSObjectiveZone zone = sector.GetComponent<RTSObjectiveZone>();
   if(zone != null && zone.captured) ownedSectors++;
  }
  points = Mathf.Min(maxPoints,points+baseIncome+ownedSectors*incomePerSector);
 }
 public bool Spend(int cost){
  if(cost < 0 || points < cost) return false;
  points -= cost;
  return true;
 }
}